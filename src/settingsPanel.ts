// The settings dialog: piece set, board colours and sound.
import { BOARD_THEMES, PIECE_SETS, get, pieceUrl, set } from './settings';
import { isMuted, play, setMuted } from './sound';

export function openSettings() {
  document.querySelector('.settings-backdrop')?.remove();
  const root = document.createElement('div');
  root.className = 'modal-backdrop settings-backdrop';
  root.innerHTML = `
    <div class="modal settings" role="dialog" aria-label="Settings">
      <button class="x" title="Close">×</button>
      <div class="set-title">Settings</div>
      <div class="set-label">Pieces</div>
      <div class="set-pieces"></div>
      <div class="set-label">Blindfold</div>
      <div class="seg set-blind"><button data-bl="off">Off</button><button data-bl="paws">🐾 Paws</button><button data-bl="hidden">Hidden</button></div>
      <div class="set-label">Board</div>
      <div class="set-boards"></div>
      <div class="set-label">Sound</div>
      <button class="set-sound ghost"></button>
      <a class="set-more" href="#settings">All settings ›</a>
    </div>`;
  const render = () => {
    const s = get();
    root.querySelector('.set-pieces')!.innerHTML = PIECE_SETS.map(
      (p) => `<button data-p="${p.id}" class="${s.pieces === p.id ? 'sel' : ''}" title="${p.name}">
        <span class="pv"><img src="${pieceUrl('wN', p.id)}" alt=""><img src="${pieceUrl('bK', p.id)}" alt=""></span>${p.name}</button>`,
    ).join('');
    root.querySelector('.set-boards')!.innerHTML = BOARD_THEMES.map(
      (b) => `<button data-b="${b.id}" class="${s.board === b.id ? 'sel' : ''}" title="${b.name}">
        <span class="sw" style="background-image:conic-gradient(${b.dark} 0 25%, ${b.light} 0 50%, ${b.dark} 0 75%, ${b.light} 0)"></span>${b.name}</button>`,
    ).join('');
    root.querySelectorAll<HTMLElement>('[data-bl]').forEach((x) => x.classList.toggle('sel', x.dataset.bl === s.blindfold));
    root.querySelector('.set-sound')!.textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
  };
  render();
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === root || t.closest('.x') || t.closest('.set-more')) return root.remove();
    const p = t.closest<HTMLElement>('[data-p]');
    const b = t.closest<HTMLElement>('[data-b]');
    const bl = t.closest<HTMLElement>('[data-bl]');
    if (bl) set({ blindfold: bl.dataset.bl as never });
    else if (p) set({ pieces: p.dataset.p as never });
    else if (b) set({ board: b.dataset.b as never });
    else if (t.closest('.set-sound')) {
      setMuted(!isMuted());
      play('move');
    } else return;
    render();
  });
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') {
      root.remove();
      document.removeEventListener('keydown', esc);
    }
  });
  document.body.append(root);
}
