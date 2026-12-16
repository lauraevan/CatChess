// The Settings page: profile, board and pieces (with a live preview), gameplay, the cats, sound and your data.
import { BOARD_THEMES, PIECE_SETS, boardPieceUrl, get, pieceUrl, resetSettings, set, type Settings } from './settings';
import { isMuted, play, setMuted } from './sound';
import { ICONS } from './icons';

/** A small position for the preview: a few pieces, the last move and one piece's moves shown. */
const PREVIEW: Record<string, string> = {
  a8: 'bR', e8: 'bK', f7: 'bP', g7: 'bP', h7: 'bP', c6: 'bN', d5: 'bP',
  e4: 'wP', f3: 'wN', c4: 'wB', d1: 'wQ', g2: 'wP', h2: 'wP', g1: 'wK', f1: 'wR',
};
const PREVIEW_LAST = ['f2', 'f3'];
const PREVIEW_SEL = 'f3';
const PREVIEW_DESTS = ['g5', 'h4', 'e5', 'd2', 'd4', 'e1'];

export function renderSettingsPage(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'screen settings-page';
  const sw = (key: keyof Settings, label: string, hint = '') =>
    `<label class="st-switch"><span class="st-l"><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" data-k="${key}"><i></i></label>`;
  const seg = (key: string, opts: [string, string][]) =>
    `<div class="seg st-seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div>`;

  el.innerHTML = `
    <div class="st-wrap">
      <h1 class="page-title">${ICONS.settings}Settings</h1>
      <nav class="st-tabs">
        <a href="#st-profile">Profile</a><a href="#st-board">Board</a><a href="#st-game">Gameplay</a><a href="#st-cats">Cats</a><a href="#st-sound">Sound</a><a href="#st-data">Data</a>
      </nav>
      <div class="st-grid">
        <div class="st-main">
          <section class="st-card" id="st-profile">
            <h2>${ICONS.you}Profile</h2>
            <div class="st-row"><span class="st-l"><b>Your name</b><small>Shown in the greeting and on your side of the board</small></span>
              <input class="st-name" maxlength="20" placeholder="You" autocomplete="off"></div>
            <div class="st-row"><span class="st-l"><b>Usual colour</b><small>Which side you start with on the Play page</small></span>
              ${seg('color', [['w', 'White'], ['r', 'Random'], ['b', 'Black']])}</div>
          </section>

          <section class="st-card" id="st-board">
            <h2>${ICONS.play}Board &amp; pieces</h2>
            <h3>Board colours</h3>
            <div class="st-boards"></div>
            <h3>Piece set</h3>
            <div class="st-pieces"></div>
            <div class="st-row"><span class="st-l"><b>Blindfold</b><small>Play from memory: in games your pieces and the cat's show as paw prints, or not at all. The real pieces come back when the game ends.</small></span>
              ${seg('blindfold', [['off', 'Off'], ['paws', 'Paws'], ['hidden', 'Hidden']])}</div>
            <h3>On the board</h3>
            ${sw('coords', 'Coordinates', 'Letters and numbers on the edge squares')}
            ${sw('legalDots', 'Show legal moves', 'Dots where the picked-up piece can go')}
            ${sw('lastMove', 'Highlight the last move')}
            <div class="st-row"><span class="st-l"><b>Piece animation</b><small>How fast pieces slide</small></span>
              ${seg('anim', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast'], ['off', 'Off']])}</div>
          </section>

          <section class="st-card" id="st-game">
            <h2>${ICONS.flag}Gameplay</h2>
            ${sw('autoQueen', 'Always promote to a queen', 'Skip the promotion picker')}
            ${sw('confirmResign', 'Confirm before resigning', 'Press Resign twice to give up')}
            <a class="st-link" href="#coach">${ICONS.bulb}<span><b>Coach settings</b><small>Who coaches you, hints and personality</small></span><em>›</em></a>
          </section>

          <section class="st-card" id="st-cats">
            <h2>${ICONS.paw}The cats</h2>
            <div class="st-row"><span class="st-l"><b>Cat chatter</b><small>How often the cats talk during a game</small></span>
              ${seg('chatter', [['lots', 'Lots'], ['normal', 'Normal'], ['quiet', 'Quiet'], ['off', 'Off']])}</div>
            ${sw('paws', 'Paws move the pieces', "The cat's paw reaches in to push its piece")}
            ${sw('confetti', 'Confetti when you win')}
          </section>

          <section class="st-card" id="st-sound">
            <h2>${ICONS.sound}Sound</h2>
            <label class="st-switch"><span class="st-l"><b>Sound effects</b></span><input type="checkbox" class="st-sound"><i></i></label>
            <div class="st-row"><span class="st-l"><b>Volume</b></span>
              <div class="st-vol"><input type="range" min="0" max="100" step="5"><span></span><button class="ghost st-test">Test</button></div></div>
          </section>

          <section class="st-card" id="st-data">
            <h2>${ICONS.history}Your data</h2>
            <p class="st-note">Your stars, games, awards and settings live in this browser only. Save a backup to move them to another device.</p>
            <div class="st-btns">
              <button class="ghost st-export">Save backup</button>
              <label class="ghost st-import">Load backup<input type="file" accept="application/json,.json" hidden></label>
              <button class="ghost st-reset-set">Reset settings</button>
              <button class="danger st-reset-all">Erase all progress</button>
            </div>
            <div class="st-msg" hidden></div>
          </section>
        </div>

        <aside class="st-side">
          <div class="st-card st-preview">
            <h3>Preview</h3>
            <div class="st-pv"></div>
            <small class="st-pv-note">This is how your board will look.</small>
          </div>
        </aside>
      </div>
    </div>`;

  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;

  function drawPreview() {
    const s = get();
    let html = '';
    for (let r = 8; r >= 1; r--)
      for (let f = 0; f < 8; f++) {
        const sq = 'abcdefgh'[f] + r;
        const light = (f + r) % 2 === 1;
        const p = PREVIEW[sq];
        const cls = ['pv-sq', light ? 'light' : 'dark'];
        if (s.lastMove && PREVIEW_LAST.includes(sq)) cls.push('last');
        if (sq === PREVIEW_SEL) cls.push('sel');
        if (s.legalDots && PREVIEW_DESTS.includes(sq)) cls.push(p ? 'cap' : 'dot');
        const coords = s.coords ? `${f === 0 ? `<i class="rk">${r}</i>` : ''}${r === 1 ? `<i class="fl">${'abcdefgh'[f]}</i>` : ''}` : '';
        html += `<div class="${cls.join(' ')}">${coords}${p ? `<img src="${boardPieceUrl(p)}" alt="">` : ''}</div>`;
      }
    $('.st-pv').innerHTML = html;
  }

  function render() {
    const s = get();
    $('.st-boards').innerHTML = BOARD_THEMES.map(
      (b) => `<button data-b="${b.id}" class="${s.board === b.id ? 'sel' : ''}"><span class="sw" style="background-image:conic-gradient(${b.dark} 0 25%, ${b.light} 0 50%, ${b.dark} 0 75%, ${b.light} 0)"></span>${b.name}</button>`,
    ).join('');
    $('.st-pieces').innerHTML = PIECE_SETS.map(
      (p) => `<button data-p="${p.id}" class="${s.pieces === p.id ? 'sel' : ''}"><span class="pv"><img src="${pieceUrl('wN', p.id)}" alt=""><img src="${pieceUrl('bQ', p.id)}" alt=""></span>${p.name}</button>`,
    ).join('');
    el.querySelectorAll<HTMLInputElement>('input[data-k]').forEach((i) => (i.checked = !!s[i.dataset.k as keyof Settings]));
    const segVal: Record<string, string> = { blindfold: s.blindfold, anim: s.anim, chatter: s.chatter, color: localStorage.getItem('catchess.color') ?? 'r' };
    el.querySelectorAll<HTMLElement>('.st-seg').forEach((g) => g.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('sel', b.dataset.v === segVal[g.dataset.k!])));
    const name = $<HTMLInputElement>('.st-name');
    if (document.activeElement !== name) name.value = s.name;
    $<HTMLInputElement>('.st-sound').checked = !isMuted();
    const vol = $<HTMLInputElement>('.st-vol input');
    vol.value = String(s.volume);
    vol.disabled = isMuted();
    $('.st-vol span').textContent = `${s.volume}%`;
    drawPreview();
  }

  const msg = (text: string) => {
    const m = $('.st-msg');
    m.hidden = false;
    m.textContent = text;
  };

  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-b]');
    const p = t.closest<HTMLElement>('[data-p]');
    const sb = t.closest<HTMLElement>('.st-seg button');
    if (b) set({ board: b.dataset.b as never });
    else if (p) set({ pieces: p.dataset.p as never });
    else if (sb) {
      const k = sb.closest<HTMLElement>('.st-seg')!.dataset.k!;
      if (k === 'color') localStorage.setItem('catchess.color', sb.dataset.v!);
      else set({ [k]: sb.dataset.v } as Partial<Settings>);
      if (k === 'anim') play('move');
    } else if (t.closest('.st-tabs a')) {
      e.preventDefault();
      el.querySelector(t.closest('a')!.getAttribute('href')!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    } else return;
    render();
  });
  el.querySelectorAll<HTMLInputElement>('input[data-k]').forEach((i) =>
    i.addEventListener('change', () => {
      set({ [i.dataset.k!]: i.checked } as Partial<Settings>);
      render();
    }),
  );
  $<HTMLInputElement>('.st-name').addEventListener('input', (e) => set({ name: (e.target as HTMLInputElement).value.slice(0, 20) }));
  $<HTMLInputElement>('.st-sound').addEventListener('change', (e) => {
    setMuted(!(e.target as HTMLInputElement).checked);
    play('move');
    render();
  });
  const vol = $<HTMLInputElement>('.st-vol input');
  vol.addEventListener('input', () => {
    set({ volume: Number(vol.value) });
    $('.st-vol span').textContent = `${vol.value}%`;
  });
  vol.addEventListener('change', () => play('capture'));
  $('.st-test').addEventListener('click', () => {
    if (isMuted()) return msg('Sound is off. Turn on sound effects first.');
    play('win');
  });

  // ---------- data ----------
  $('.st-export').addEventListener('click', () => {
    const data: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith('catchess.')) data[k] = localStorage.getItem(k)!;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'cat-chess', saved: new Date().toISOString(), data }, null, 1)], { type: 'application/json' }));
    a.download = `cat-chess-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    msg(`Backup saved (${Object.keys(data).length} items).`);
  });
  $<HTMLInputElement>('.st-import input').addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const data = json?.data;
      if (json?.app !== 'cat-chess' || typeof data !== 'object') throw new Error('not a backup');
      const keys = Object.keys(data).filter((k) => k.startsWith('catchess.') && typeof data[k] === 'string');
      if (!confirm(`Load this backup? It replaces your current stars, games and settings (${keys.length} items).`)) return;
      for (const k of Object.keys(localStorage)) if (k.startsWith('catchess.')) localStorage.removeItem(k);
      for (const k of keys) localStorage.setItem(k, data[k]);
      location.hash = '';
      location.reload();
    } catch {
      msg("That file isn't a Cat Chess backup.");
    }
  });
  $('.st-reset-set').addEventListener('click', () => {
    resetSettings();
    setMuted(false);
    render();
    msg('Settings are back to how they started. Your progress is untouched.');
  });
  $('.st-reset-all').addEventListener('click', () => {
    if (!confirm('Erase ALL progress? Stars, games, awards, streaks and settings will be gone from this browser.')) return;
    if (!confirm('Really? This cannot be undone. (Tip: Save backup first.)')) return;
    for (const k of Object.keys(localStorage)) if (k.startsWith('catchess.')) localStorage.removeItem(k);
    location.hash = '';
    location.reload();
  });

  render();
  return el;
}
