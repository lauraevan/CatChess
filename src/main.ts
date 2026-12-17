import './style.css';
import '@fontsource-variable/nunito';
import { CATS, catById, eloLabel, EVENT_CATS, isEventCat, HEAD_PHOTOS, LADDER, ROBO_MAX, roboCat, roboElo, setRoboElo, toLine, VIS_CATS, VIS_LEVELS, visCat, visLevel, type CatId, type VisLevel } from './cats';
import { GameScreen } from './game';
import * as progress from './progress';
import { play as sound } from './sound';
import { applyBoardTheme, pieceUrl, setForced, setLockCheck } from './settings';
import { getEngine, loadMaia } from './engine/browser';
import { ICONS } from './icons';
import { Board } from './board';
import { CLASS_INFO, CLASS_ORDER } from './review';
import { renderHome } from './home';
import { renderCoachPage } from './coachPage';
import { renderLearn, renderSession } from './learnPage';
import { sessionById } from './school';
import { renderSettingsPage } from './settingsPage';
import { hasRuleMods, renderSandbox, saveSetup, setupState, stateToSetup, tintsOf, type SandboxSetup } from './sandbox';
import { CustomGame } from './customGame';
import { chosenTc, GROUP_ICON, setChosenTc, tcById, TIME_CONTROLS, tcName } from './clock';
import { eventActive, eventPrev, EVENT_NAME, MEME_BOARD_COINS, MEME_COINS, MEME_PIECES_COINS, timeLeftLabel } from './event';
import { ACHIEVEMENTS, unlocked as unlockedAwards } from './achievements';

/** The Awards page: every achievement, earned ones in colour with the date. */
function renderAwards(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'screen awards-page';
  const have = unlockedAwards();
  const got = ACHIEVEMENTS.filter((a) => have[a.id]).length;
  const pct = Math.round((100 * got) / ACHIEVEMENTS.length);
  el.innerHTML = `
    <div class="aw-wrap">
      <h1 class="page-title">${ICONS.trophy}Awards</h1>
      <div class="aw-progress"><div><b>${got}</b> of ${ACHIEVEMENTS.length} unlocked</div><div class="aw-bar"><i style="width:${pct}%"></i></div></div>
      <div class="aw-grid">${ACHIEVEMENTS.map((a) => {
        const at = have[a.id];
        const when = at ? new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
        return `<div class="aw ${a.tier} ${at ? 'on' : 'off'}"><div class="aw-badge"><span>${a.icon}</span></div><div class="aw-txt"><b>${a.name}</b><small>${a.desc}</small>${at ? `<em>${when}</em>` : ''}</div></div>`;
      }).join('')}</div>
    </div>`;
  return el;
}

// The page: a sidebar (a tab bar on phones) and the current screen beside it.
document.getElementById('app')!.outerHTML = `
  <div class="shell">
    <nav class="sidebar">
      <a class="brand" href="#">${ICONS.logo}<span>Cat Chess</span></a>
      <a class="nav-item" data-route="" href="#">${ICONS.home}<span>Home</span></a>
      <a class="nav-item" data-route="cats" href="#cats">${ICONS.play}<span>Play</span></a>
      <a class="nav-item" data-route="sandbox" href="#sandbox">${ICONS.sandbox}<span>Sandbox</span></a>
      <a class="nav-item" data-route="history" href="#history">${ICONS.history}<span>History</span></a>
      <a class="nav-item" data-route="stats" href="#stats">${ICONS.stats}<span>Stats</span></a>
      <a class="nav-item" data-route="learn" href="#learn">${ICONS.cap}<span>Learn</span></a>
      <a class="nav-item" data-route="coach" href="#coach">${ICONS.bulb}<span>Coach</span></a>
      <a class="nav-item" data-route="awards" href="#awards">${ICONS.trophy}<span>Awards</span></a>
      <a class="nav-item" data-route="settings" href="#settings">${ICONS.settings}<span>Settings</span></a>
      <a class="ixl-btn" href="https://www.ixl.com/" rel="noopener" title="Go to IXL">IXL</a>
      <div class="nav-foot"></div>
    </nav>
    <main id="app"></main>
  </div>`;
const app = document.getElementById('app')!;
// The IXL button leaves for ixl.com. Inside a frame (the artifact viewer) it opens a new tab instead.
document.querySelector<HTMLAnchorElement>('.ixl-btn')!.target = window.top === window.self ? '_self' : '_blank';
window.addEventListener('catchess:progress', () => updateNav());

/** Highlights the sidebar item for the current page and shows the player's stars and streak under it. */
function updateNav() {
  const h = location.hash.slice(1);
  const section = h === 'history' || h.startsWith('replay-') ? 'history' : h === 'stats' ? 'stats' : h === 'coach' ? 'coach' : h.startsWith('learn') ? 'learn' : h === 'awards' ? 'awards' : h.startsWith('sandbox') ? 'sandbox' : h === 'settings' ? 'settings' : h === '' ? '' : 'cats';
  document.querySelectorAll<HTMLElement>('.nav-item[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === section));
  const s = progress.streak();
  document.querySelector('.nav-foot')!.innerHTML =
    `<div class="nf">${ICONS.star}<b>${progress.totalStars()}</b><small>/ ${LADDER.length * 3}</small></div>` +
    `<div class="nf fire">${ICONS.fire}<b>${s.streak}</b><small>streak</small></div>`;
}
applyBoardTheme();
// The Meme board and pieces are earned with meme coins, then kept for good.
setLockCheck((kind, id) => {
  if (id !== 'meme') return null;
  const need = kind === 'board' ? MEME_BOARD_COINS : MEME_PIECES_COINS;
  return progress.memeCoins() >= need ? null : `${need} meme coins`;
});
let current: { destroy(): void } | null = null;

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
  if (h === 'coach') {
    const page = renderCoachPage();
    return show(page.el, page.cleanup);
  }
  if (h === 'learn') return show(renderLearn(navigate));
  if (h.startsWith('learn-') && sessionById(h.slice(6))) {
    const page = renderSession(h.slice(6), navigate);
    return show(page.el, page.cleanup);
  }
  if (h === 'awards') return show(renderAwards());
  if (h === 'settings') return show(renderSettingsPage());
  if (h === 'sandbox') {
    const page = renderSandbox({ play: startSandbox });
    return show(page.el, page.cleanup);
  }
  if (h === 'sandbox-play') {
    if (current) return;
    return navigate('sandbox');
  }
  if (h.startsWith('replay-')) {
    const g = progress.gameById(h.slice(7));
    if (g) return openReplay(g);
    return navigate('history');
  }
  if (h === 'play') {
    if (current) return;
    const g = progress.loadGame();
    if (g && g.catId === 'robo' && g.elo !== undefined) setRoboElo(g.elo);
    if (g) return startGame(g.catId, g.color, g.moves, progress.visOf(g));
    return navigate('');
  }
  if (CATS.some((c) => c.id === h)) {
    if (h === 'hydra' && progress.isUnlocked('hydra') && !progress.hydraSeen()) return hydraReveal();
    return renderPlay(h as CatId);
  }
  if (h === 'cats') return renderPlay();
  const page = renderHome({
    go: navigate,
    resume: () => {
      const g = progress.loadGame();
      if (!g) return navigate('');
      if (g.catId === 'robo' && g.elo !== undefined) setRoboElo(g.elo);
      startGame(g.catId, g.color, g.moves, progress.visOf(g));
    },
  });
  show(page.el, page.cleanup);
}
window.addEventListener('hashchange', route);

const home = () => navigate('cats');
const playCat = (id: CatId) => navigate(id);
const history = () => navigate('history');
const rematch = (id: CatId, vis: VisLevel | null = null) => {
  const pref = localStorage.getItem('catchess.color') ?? 'r';
  startGame(id, pref === 'w' || pref === 'b' ? pref : Math.random() < 0.5 ? 'w' : 'b', [], vis);
};

let cleanup: (() => void) | null = null;
function show(el: HTMLElement, onLeave?: () => void) {
  current?.destroy();
  current = null;
  cleanup?.();
  cleanup = onLeave ?? null;
  app.replaceChildren(el);
  window.scrollTo(0, 0);
}

// ---------- play: pick a cat (board on the left, the cats on the right) ----------

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** The cat to show when none is named: the last one picked, else the first one not yet beaten. */
function defaultCat(): CatId {
  const last = localStorage.getItem('catchess.lastCat') as CatId | null;
  if (last && CATS.some((c) => c.id === last) && (!isEventCat(last) || progress.isUnlocked(last))) return last;
  return LADDER.find((id) => id !== 'hydra' && !progress.isBeaten(id)) ?? (progress.isUnlocked('hydra') ? 'hydra' : progress.GUARDS[0]);
}

function renderPlay(selected: CatId = defaultCat()) {
  const el = document.createElement('div');
  el.className = 'screen play-page';
  const saved = progress.loadGame();
  const savedVis = progress.visOf(saved);
  const savedCat = saved ? (savedVis ? visCat(saved.catId, savedVis) : catById(saved.catId)) : null;
  const guardsDone = progress.guardsBeaten();
  el.innerHTML = `
    <div class="layout">
      <div class="board-col">
        <div class="pbar opp"><img class="pav" alt=""><div class="pinfo"><div class="pname"></div></div></div>
        <div class="board-wrap"></div>
        <div class="pbar me"><div class="pav you">${ICONS.you}</div><div class="pinfo"><div class="pname">You</div></div></div>
      </div>
      <aside class="bots-panel">
        <div class="bp-head">${ICONS.paw}<span>Play Cats</span></div>
        <div class="bp-scroll">
          ${
            savedCat
              ? `<div class="resume"><img src="${savedCat.avatar}" alt=""><div>Game in progress vs <b>${savedCat.name}</b></div><button class="primary resume-btn">Resume</button><button class="ghost discard" title="Discard">✕</button></div>`
              : ''
          }
          <div class="bp-hero">
            <div class="bp-av"><img alt=""><span class="lock">${ICONS.lock}</span></div>
            <div class="bubble show"><img class="head" hidden alt=""><span class="text"></span></div>
          </div>
          <div class="bp-name"></div>
          <div class="bp-bio"></div>
          <div class="bp-extra"></div>
          ${
            eventActive()
              ? `<div class="bp-group meme-event">
            <div class="me-banner"><div class="me-title"><span class="me-rb">😹</span>${EVENT_NAME}</div><div class="me-sub"><b class="me-left">${timeLeftLabel()}</b> · ${progress.eventBeaten()} of ${EVENT_CATS.length} beaten · ${progress.eventStars()}★</div></div>
            <div class="bp-grid memegrid"></div>
            <div class="me-coins">
              <div class="mc-head"><span class="coin">🪙</span><b>${progress.memeCoins()}</b> meme coins <small>per win</small></div>
              <div class="mc-chart">${EVENT_CATS.map((id) => `<div class="mc-row"><img src="${catById(id).avatar}" alt=""><span>${catById(id).name}</span><i style="width:${(100 * (MEME_COINS[id] ?? 0)) / Math.max(...EVENT_CATS.map((x) => MEME_COINS[x] ?? 0))}%"></i><b>+${MEME_COINS[id]}</b></div>`).join('')}</div>
              ${[['Meme board', MEME_BOARD_COINS], ['Meme pieces', MEME_PIECES_COINS]].map(([label, need]) => {
                const have = progress.memeCoins();
                const done = have >= (need as number);
                return `<div class="mc-goal ${done ? 'done' : ''}"><div class="mc-gt"><span>${done ? '✓' : '🔒'} ${label} <small>for good</small></span><small>${done ? 'Unlocked! Pick it in Settings' : `${have} / ${need}`}</small></div><div class="mc-bar"><i style="width:${Math.min(100, (100 * have) / (need as number))}%"></i></div></div>`;
              }).join('')}
            </div>
            <div class="me-note">Limited time! Beat each meme cat to unlock the next. Mittens is open from the start. He is only rated 1! Their games use the space board and meme pieces. Takebacks earn no coins.</div>
          </div>`
              : ''
          }
          <div class="bp-group">
            <div class="bp-gtitle">Warm-ups &amp; Kittens <small>just for fun and stars</small></div>
            <div class="bp-grid guards warm"></div>
          </div>
          <div class="bp-group">
            <div class="bp-gtitle">Hydra Guards <small>${guardsDone} of ${progress.GUARDS.length} beaten</small></div>
            <div class="bp-grid guards main"></div>
          </div>
          <div class="bp-group">
            <div class="bp-gtitle">Visualization <small>learn to play without looking</small></div>
            <div class="visgrid"></div>
          </div>
          <div class="bp-group">
            <div class="bp-gtitle">Practice <small>any strength</small></div>
            <div class="bp-grid practice"></div>
          </div>
          <div class="bp-group">
            <div class="bp-gtitle bossg">Final Boss</div>
            <div class="bp-grid bossgrid"></div>
          </div>
        </div>
        <div class="bp-foot">
          <div class="tc-pick">
            <div class="tc-pop" hidden></div>
            <button class="tc-btn" title="Time control"><span class="tc-cur"></span><span class="car">▾</span></button>
          </div>
          <div class="colors">
            <button data-c="w" title="Play as White"><span class="king"><img src="${pieceUrl('wK')}" alt=""></span></button>
            <button data-c="r" title="Random colour"><span class="king half"><img src="${pieceUrl('wK')}" alt=""><img src="${pieceUrl('bK')}" alt=""></span></button>
            <button data-c="b" title="Play as Black"><span class="king"><img src="${pieceUrl('bK')}" alt=""></span></button>
          </div>
          <button class="primary play big">Play</button>
        </div>
      </aside>
    </div>
    <footer class="foot">
      <button class="link reset">Reset progress</button>
      <span>Cats' moves: Maia-3 by CSSLab, U. of Toronto (AGPLv3) · Engine: Stockfish (GPLv3) · Pieces: sadsnake1 (CC BY-NC-SA 4.0), Armando Hernandez Marroquin and Colin M.L. Burnett (GPLv2+)</span>
    </footer>`;

  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const board = new Board($('.board-wrap'), { destinations: () => [], isPromotion: () => false, onMove: () => {} });
  board.setInteractive(null);
  board.setPosition(START_FEN);

  // The cat tiles.
  const tile = (id: CatId, vis: VisLevel | null = null) => {
    const c = id === 'robo' ? roboCat() : vis ? visCat(id, vis) : catById(id);
    const unlocked = progress.isUnlocked(id);
    const hidden = id === 'hydra' && !unlocked;
    const have = progress.stars(id).length;
    const b = document.createElement('button');
    b.className = `bt ${id} ${vis ? `vis v-${vis}` : ''} ${unlocked ? '' : 'locked'} ${progress.isBeaten(id) && !vis ? 'beaten' : ''}`;
    b.dataset.id = id;
    if (vis) b.dataset.vis = vis;
    b.title = hidden ? '???' : `${c.name} (${c.elo})`;
    b.innerHTML = `<span class="bt-av"><img src="${hidden ? catById(id).avatar : c.avatar}" alt="">${progress.isBeaten(id) && !vis ? '<i class="tick">✓</i>' : ''}${unlocked ? '' : `<i class="lk">${ICONS.lock}</i>`}</span>
      <span class="bt-name">${hidden ? '???' : vis ? visLevel(vis).label : c.name}</span>
      ${vis ? '' : `<span class="bt-elo">${hidden ? '????' : eloLabel(c.elo)}</span>`}
      ${unlocked && id !== 'robo' && !vis ? `<span class="bt-stars">${[0, 1, 2].map((i) => `<b class="${i < have ? 'on' : ''}">★</b>`).join('')}</span>` : ''}`;
    b.addEventListener('click', () => select(id, true, vis));
    return b;
  };
  progress.WARMUPS.forEach((id) => $('.guards.warm').append(tile(id)));
  progress.GUARDS.forEach((id) => $('.guards.main').append(tile(id)));
  $('.bossgrid').append(tile('hydra'));
  if (eventActive()) EVENT_CATS.forEach((id) => $('.memegrid').append(tile(id)));
  const leftTimer = window.setInterval(() => {
    const t = el.querySelector('.me-left');
    if (!el.isConnected) return clearInterval(leftTimer);
    if (t) t.textContent = timeLeftLabel();
  }, 60000);
  $('.practice').append(tile('robo'));
  // Visualization: each cat in a row, from eyes open to blindfolded.
  for (const id of VIS_CATS) {
    const c = catById(id);
    const hidden = id === 'hydra' && !progress.isUnlocked(id);
    const row = document.createElement('div');
    row.className = 'vis-row';
    row.innerHTML = `<div class="vr-head"><b>${hidden ? '???' : c.name}</b><span>${hidden ? '????' : c.elo}</span></div><div class="vr-tiles"></div>`;
    const tiles = row.querySelector('.vr-tiles')!;
    tiles.append(tile(id));
    for (const L of VIS_LEVELS) tiles.append(tile(id, L.id));
    // The first tile is the normal cat: in this row it is just labelled "Eyes open".
    tiles.firstElementChild!.querySelector('.bt-name')!.textContent = hidden ? '???' : 'Eyes open';
    tiles.firstElementChild!.querySelector('.bt-elo')?.remove();
    tiles.firstElementChild!.querySelector('.bt-stars')?.remove();
    $('.visgrid').append(row);
  }

  // Time control: no timer by default, or bullet / blitz / rapid / classical.
  const tcPop = $('.tc-pop');
  const groups = ['Bullet', 'Blitz', 'Rapid', 'Classical'] as const;
  const markTc = () => {
    const t = chosenTc();
    $('.tc-cur').textContent = t ? `${GROUP_ICON[t.group]} ${tcName(t)}` : '∞ No timer';
    tcPop.innerHTML =
      groups.map((g) => `<div class="tc-row"><b>${GROUP_ICON[g]} ${g}</b><div>${TIME_CONTROLS.filter((x) => x.group === g).map((x) => `<button class="tc ${t?.id === x.id ? 'sel' : ''}" data-tc="${x.id}">${x.label}</button>`).join('')}</div></div>`).join('') +
      `<button class="tc tc-none ${t ? '' : 'sel'}" data-tc="">∞ No timer</button>`;
  };
  markTc();
  $('.tc-btn').addEventListener('click', () => (tcPop.hidden = !tcPop.hidden));
  tcPop.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-tc]');
    if (!b) return;
    setChosenTc(b.dataset.tc || null);
    markTc();
    tcPop.hidden = true;
  });

  // Colour choice: also turns the preview board.
  let color = localStorage.getItem('catchess.color') ?? 'r';
  const colorBtns = el.querySelectorAll<HTMLButtonElement>('.colors button');
  const markColor = () => {
    colorBtns.forEach((b) => b.classList.toggle('sel', b.dataset.c === color));
    const o = color === 'b' ? 'b' : 'w';
    board.setOrientation(o);
  };
  colorBtns.forEach((b) =>
    b.addEventListener('click', () => {
      color = b.dataset.c!;
      localStorage.setItem('catchess.color', color);
      markColor();
    }),
  );
  markColor();

  // The selected cat: hero, speech bubble, player bar.
  let speakToken = 0;
  const bubble = $('.bubble');
  const bubbleText = $('.bubble .text');
  const head = $<HTMLImageElement>('.bubble .head');
  const say = (text: string, who?: string) => {
    bubbleText.textContent = text;
    if (who && who !== 'all' && HEAD_PHOTOS[who as keyof typeof HEAD_PHOTOS]) {
      head.src = HEAD_PHOTOS[who as keyof typeof HEAD_PHOTOS];
      head.hidden = false;
    } else head.hidden = true;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
  };
  // Robo Cat's strength: a slider, a number box and presets, all kept in step.
  const ROBO_PRESETS = [100, 300, 550, 800, 1200, 1600, 2000, 2500, ROBO_MAX];
  function roboNote(elo: number) {
    if (elo >= ROBO_MAX) return 'Full-strength Stockfish. Good luck.';
    if (elo >= 1500) return `Stockfish, held back to about ${Math.round(elo)}.`;
    return 'Human-style moves, the same engine the ladder cats use.';
  }
  function roboControls(elo: number) {
    return `<div class="robo-ctl">
      <div class="rc-top"><label for="robo-elo-num">Strength</label><input id="robo-elo-num" type="number" min="0" max="${ROBO_MAX}" step="1" value="${elo}" inputmode="numeric"></div>
      <input id="robo-elo" type="range" min="0" max="${ROBO_MAX}" step="10" value="${elo}" aria-label="Robo Cat's rating">
      <div class="rc-presets">${ROBO_PRESETS.map((v) => `<button data-v="${v}">${eloLabel(v)}</button>`).join('')}</div>
      <div class="rc-note"></div>
    </div>`;
  }
  let roboTalk = 0;
  function bindRobo() {
    const range = $<HTMLInputElement>('#robo-elo');
    const num = $<HTMLInputElement>('#robo-elo-num');
    const set = (v: number, from?: HTMLElement) => {
      const elo = Math.max(0, Math.min(ROBO_MAX, Math.round(v || 0)));
      setRoboElo(elo);
      if (from !== range) range.value = String(elo);
      if (from !== num) num.value = String(elo);
      range.style.setProperty('--fill', `${(100 * elo) / ROBO_MAX}%`);
      const label = eloLabel(elo);
      $('.bp-name .elo').textContent = label;
      $('.pbar.opp .pname .elo').textContent = `(${label})`;
      el.querySelector('.bt.robo .bt-elo')!.textContent = label;
      $('.rc-note').textContent = roboNote(elo);
      el.querySelectorAll<HTMLButtonElement>('.rc-presets button').forEach((b) => b.classList.toggle('on', +b.dataset.v! === elo));
      clearTimeout(roboTalk);
      if (from) roboTalk = window.setTimeout(() => say(elo >= ROBO_MAX ? 'MAXIMUM POWER. *fans spinning*' : `RECALIBRATING... STRENGTH SET TO ${label}.`), 350);
    };
    range.addEventListener('input', () => set(+range.value, range));
    num.addEventListener('input', () => num.value !== '' && set(+num.value, num));
    num.addEventListener('change', () => set(+num.value));
    el.querySelectorAll<HTMLButtonElement>('.rc-presets button').forEach((b) => b.addEventListener('click', () => set(+b.dataset.v!, b)));
    set(roboElo());
  }

  let selectedVis: VisLevel | null = null;
  function select(id: CatId, byClick = false, vis: VisLevel | null = null) {
    const c = id === 'robo' ? roboCat() : vis ? visCat(id, vis) : catById(id);
    selectedVis = vis;
    const unlocked = progress.isUnlocked(id);
    if (byClick && id === 'hydra' && unlocked && !progress.hydraSeen()) return navigate('hydra');
    selected = id;
    if (unlocked) localStorage.setItem('catchess.lastCat', id);
    if (location.hash.slice(1) !== id && (location.hash.slice(1) !== '' || byClick)) window.history.replaceState(null, '', '#' + id);
    const hidden = id === 'hydra' && !unlocked;
    el.classList.toggle('theme-hydra', id === 'hydra' && unlocked);
    el.classList.toggle('theme-meme', isEventCat(id));
    setForced(isEventCat(id) ? { pieces: 'meme' } : null);
    for (const x of CATS) el.classList.toggle(x.id, x.id === id && !hidden);
    el.querySelectorAll<HTMLElement>('.bt').forEach((b) => b.classList.toggle('sel', b.dataset.id === id && (b.dataset.vis ?? null) === vis));
    el.classList.toggle('vis-sel', !!vis);
    $<HTMLImageElement>('.bp-av img').src = hidden ? catById(id).avatar : c.avatar;
    $('.bp-av').classList.toggle('locked', !unlocked);
    $('.bp-name').innerHTML = hidden
      ? `??? <span class="elo">????</span>`
      : `${c.name} <span class="elo">${eloLabel(c.elo)}</span>${id === 'hydra' ? '<span class="boss">FINAL BOSS</span>' : id === 'nyan' ? '<span class="boss meme">EVENT BOSS</span>' : isEventCat(id) ? '<span class="boss meme">EVENT</span>' : ''}`;
    $('.bp-bio').textContent = hidden ? 'Something waits at the top of the ladder. Beat all four house cats to wake it.' : c.bio;
    $('.bp-extra').innerHTML = id === 'robo'
      ? roboControls(c.elo)
      : vis && unlocked
      ? `<div class="vis-ctl"><div class="vis-steps">${VIS_LEVELS.map((L, i) => `<i class="${L.id === vis ? 'on' : VIS_LEVELS.findIndex((x) => x.id === vis) > i ? 'done' : ''}"></i>`).join('')}</div><div class="vis-note"><b>Step ${VIS_LEVELS.findIndex((x) => x.id === vis) + 1} of 4.</b> ${visLevel(vis).how} Hold Peek in a game to look for a moment. Just for practice: no stars.</div></div>`
      : unlocked
      ? `<div class="goals">${progress.STARS.map((st) => `<span class="${progress.stars(id).includes(st.id) ? 'on' : ''}">★ ${st.label}</span>`).join('')}</div>`
      : isEventCat(id)
      ? `<div class="lockrow meme"><small>${eventActive() ? `Beat ${catById(eventPrev(id)!).name} to unlock.` : 'The Meme Cat Event has ended. Thanks for playing!'}</small></div>`
      : `<div class="lockrow"><div class="lockbar"><i style="width:${(100 * guardsDone) / progress.GUARDS.length}%"></i></div><small>${guardsDone} / ${progress.GUARDS.length}</small></div>`;
    $<HTMLImageElement>('.pbar.opp .pav').src = hidden ? catById(id).avatar : c.avatar;
    // The preview board shows what the step hides (the cat plays the top side).
    const top = board.getOrientation() === 'w' ? 'b' : 'w';
    board.blind = !vis || !unlocked ? 'off' : vis === 'peek' ? 'paws' : vis === 'half' ? `ghost-${top}` : vis === 'blind' ? 'hidden' : 'off';
    board.refreshPieceImages();
    $('.pbar.opp .pname').innerHTML = hidden ? '??? <span class="elo">(????)</span>' : `${c.name} <span class="elo">(${eloLabel(c.elo)})</span>`;
    if (id === 'robo') bindRobo();

    const play = $<HTMLButtonElement>('.play');
    play.disabled = !unlocked;
    play.textContent = unlocked ? `Play ${c.name}` : 'Locked';
    // Speak.
    const token = ++speakToken;
    if (hidden) return say('...');
    const lines = c.lines.intro.map(toLine);
    let i = 0;
    const next = () => {
      if (token !== speakToken || !el.isConnected) return;
      const l = lines[i];
      say(l.text, l.head);
      if (++i < lines.length) setTimeout(next, 2600);
    };
    next();
  }

  $('.play').addEventListener('click', () => {
    if (!progress.isUnlocked(selected)) return;
    const real = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : (color as 'w' | 'b');
    startGame(selected, real, [], selectedVis);
  });
  // An in-page confirm: browser dialogs are blocked where the game is embedded.
  let armed = false;
  $('.reset').addEventListener('click', (e) => {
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
    localStorage.removeItem('catchess.lastCat');
    navigate('cats');
  });
  el.querySelector('.resume-btn')?.addEventListener('click', () => {
    const g = progress.loadGame()!;
    if (g.catId === 'robo' && g.elo !== undefined) setRoboElo(g.elo);
    startGame(g.catId, g.color, g.moves, progress.visOf(g));
  });
  el.querySelector('.discard')?.addEventListener('click', () => {
    progress.clearSavedGame();
    renderPlay(selected);
  });
  show(el, () => {
    setForced(null);
    board.destroy();
  });
  select(selected);
  void getEngine(); // warm up the engines while the player picks
  loadMaia().catch(() => {});
}

function startGame(id: CatId, color: 'w' | 'b', moves: string[] = [], vis: VisLevel | null = null) {
  const g = new GameScreen(id, color, { home, playCat, history, rematch }, moves, null, null, vis);
  show(g.el);
  current = g;
  if (location.hash !== '#play') location.hash = 'play';
}

const sandboxHandlers = () => ({
  home,
  playCat,
  history,
  rematch,
  editBoard: (fen: string, catId: CatId, color: 'w' | 'b', tints?: Record<string, string>) => {
    saveSetup({ fen, player: color, catId, mods: tints ? Object.fromEntries(Object.entries(tints).map(([sq, tint]) => [sq, { tint }])) : undefined });
    navigate('sandbox');
  },
  sandboxAgain: (fen: string, catId: CatId, color: 'w' | 'b', tints?: Record<string, string>) =>
    startSandbox({ fen, player: color, catId, mods: tints ? Object.fromEntries(Object.entries(tints).map(([sq, tint]) => [sq, { tint }])) : undefined }),
});

function startSandbox(s: SandboxSetup) {
  if (hasRuleMods(s.mods)) {
    // Custom pieces: their own rules, board and brain.
    const g = new CustomGame(setupState(s), s.player, s.catId, {
      editBoard: (st, player, catId) => {
        saveSetup(stateToSetup(st, player, catId));
        navigate('sandbox');
      },
      again: () => startSandbox(s),
    });
    show(g.el);
    current = g;
    if (location.hash !== '#sandbox-play') location.hash = 'sandbox-play';
    return;
  }
  const g = new GameScreen(s.catId, s.player, sandboxHandlers(), [], null, { fen: s.fen, tints: tintsOf(s.mods) });
  show(g.el);
  current = g;
  if (location.hash !== '#sandbox-play') location.hash = 'sandbox-play';
}

function openReplay(rec: progress.GameRecord) {
  const g = new GameScreen(rec.catId, rec.color, { home, playCat, history, rematch }, rec.moves, rec, null, progress.visOf(rec));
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
      const gv = progress.visOf(g);
      const c = gv ? visCat(g.catId, gv) : catById(g.catId);
      const acc = g.accuracy ? g.accuracy[g.color].toFixed(1) : '–';
      const n = Math.ceil(g.moves.length / 2);
      const badges = g.counts
        ? (['brilliant', 'great', 'mistake', 'blunder'] as const)
            .filter((k) => g.counts!.mine[k])
            .map((k) => `<span class="hb"><span class="cls-icon ${k}">${CLASS_INFO[k].symbol}</span>${g.counts!.mine[k]}</span>`)
            .join('')
        : '';
      return `<a class="hrow ${g.result} ${g.catId}" href="#replay-${g.id}">
        <img class="hav" src="${c.avatar}" alt="">
        <div class="hmain"><div class="htop"><b>${c.name}</b> <span class="elo">${eloLabel(g.elo ?? c.elo)}</span></div>
          <div class="hsub">${fmt.format(g.date)} · ${g.color === 'w' ? 'White' : 'Black'} · ${n} moves · ${g.why}${g.tc && tcById(g.tc) ? ` · ${GROUP_ICON[tcById(g.tc)!.group]} ${tcName(tcById(g.tc))}` : ''}</div></div>
        <div class="hbadges">${badges}</div>
        <div class="hacc"><b>${acc}</b><small>accuracy</small></div>
        <div class="hres ${g.result}">${RESULT_TEXT[g.result]}</div>
      </a>`;
    })
    .join('');
  el.innerHTML = `
    <h1 class="page-title">${ICONS.history}Game history</h1>
    <p class="page-sub">Every finished game. Open one to see each move rated, from brilliant to blunder.</p>
    <div class="hlist">${rows || `<div class="empty-card">${ICONS.paw}<div>No games yet. <a href="#cats">Pick a cat</a> and play one.</div></div>`}</div>`;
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
  const everyone: CatId[] = [...LADDER, ...EVENT_CATS.filter((id) => eventActive() || progress.record(id).w + progress.record(id).l + progress.record(id).d > 0), 'robo'];
  const wins = everyone.reduce((s, id) => s + progress.record(id).w, 0);
  const played = everyone.reduce((s, id) => s + progress.record(id).w + progress.record(id).l + progress.record(id).d, 0);
  const st = progress.streak();
  const tile = (icon: string, value: string, label: string, cls = '') =>
    `<div class="tile ${cls}">${icon}<div><b>${value}</b><small>${label}</small></div></div>`;
  const perCat = everyone.map((id) => {
    const c = catById(id);
    const r = progress.record(id);
    const n = r.w + r.l + r.d;
    const locked = !progress.isUnlocked(id) && !isEventCat(id);
    const stars = progress.STARS.map((s) => `<b class="${progress.stars(id).includes(s.id) ? 'on' : ''}" title="${s.label}">★</b>`).join('');
    return `<div class="crow ${id} ${locked ? 'locked' : ''}">
      <img class="hav" src="${c.avatar}" alt="">
      <div class="hmain"><div class="htop"><b>${locked ? '???' : c.name}</b> <span class="elo">${locked ? '????' : id === 'robo' ? 'any' : c.elo}</span></div>
        <div class="wl"><i class="w" style="flex:${r.w}"></i><i class="d" style="flex:${r.d}"></i><i class="l" style="flex:${r.l}"></i>${n ? '' : '<i class="none"></i>'}</div></div>
      <div class="crec">${r.w}W ${r.l}L ${r.d}D</div>
      <span class="mini-stars">${id === 'robo' ? '' : stars}</span>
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
  el.querySelector('.face')!.addEventListener('click', () => renderPlay('hydra'));
  el.querySelector('.flee')!.addEventListener('click', home);
}

// ---------- boot ----------

route();
