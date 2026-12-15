// The Coach page: pick which cat coaches you and how it talks, with a live preview.
import { catById, type CatId } from './cats';
import { CHAT_RATES, COACH_CATS, coachSettings, DEFAULT_COACH, LINES, PERSONALITIES, saveCoach, type Chattiness, type CoachSettings, type Hints, type Personality } from './coach';
import * as progress from './progress';
import { ICONS } from './icons';

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/** Sample comments for the preview, with made-up moves filled in. */
const SAMPLES: { key: keyof (typeof LINES)['sleepy']; label: string }[] = [
  { key: 'intro', label: 'Hello' },
  { key: 'good', label: 'Good move' },
  { key: 'mistake', label: 'Mistake' },
  { key: 'blunder', label: 'Blunder' },
  { key: 'catBlunder', label: 'Free piece' },
  { key: 'hint', label: 'Hint' },
];

export function renderCoachPage(): HTMLElement {
  let s: CoachSettings = coachSettings();
  const el = document.createElement('div');
  el.className = 'screen coach-page';
  const name = () => s.nickname.trim() || catById(s.who).name;

  const seg = <T extends string>(field: keyof CoachSettings, opts: [T, string, string][]) =>
    `<div class="seg" data-field="${field}">${opts
      .map(([v, label, tip]) => `<button data-v="${v}" title="${tip}">${label}</button>`)
      .join('')}</div>`;

  el.innerHTML = `
    <div class="cp-wrap">
      <h1 class="page-title">${ICONS.bulb}Coach</h1>
      <p class="cp-sub">Pick who coaches you during games and how they talk. Changes save by themselves.</p>
      <div class="cp-grid">
        <section class="hcard cp-preview">
          <div class="cp-stage">
            <img class="cp-av" alt="">
            <div class="cp-bubble"></div>
          </div>
          <div class="cp-name"></div>
          <div class="cp-tests">${SAMPLES.map((x) => `<button class="ghost" data-k="${x.key}">${x.label}</button>`).join('')}</div>
          <label class="cp-switch"><input type="checkbox" class="cp-enabled"><span></span>Coach comments during games</label>
        </section>

        <section class="hcard cp-form">
          <h2>Who is your coach?</h2>
          <div class="cp-cats"></div>

          <h2>Nickname</h2>
          <div class="cp-nick"><span>Coach</span><input type="text" maxlength="20" placeholder="${catById(s.who).name}"></div>

          <h2>Personality</h2>
          <div class="cp-pers">${(Object.keys(PERSONALITIES) as Personality[])
            .map((p) => `<button data-p="${p}"><b>${PERSONALITIES[p].label}</b><small>${PERSONALITIES[p].blurb}</small></button>`)
            .join('')}</div>

          <h2>How much to talk</h2>
          ${seg<Chattiness>('chattiness', [
            ['quiet', 'Quiet', 'Only mistakes and blunders'],
            ['normal', 'Normal', 'Mistakes, small slips and some good moves'],
            ['chatty', 'Chatty', 'Comments on almost every move'],
          ])}

          <h2>Hints <small>(points at the piece to move, not the exact move)</small></h2>
          ${seg<Hints>('hints', [
            ['three', '3 per game', 'Three hints each game'],
            ['one', '1 per game', 'One hint each game'],
            ['off', 'Off', 'No hints at all'],
          ])}

          <h2>Extras</h2>
          <label class="cp-switch"><input type="checkbox" data-b="explain"><span></span>Explain mistakes (show the opponent's best reply)</label>
          <label class="cp-switch"><input type="checkbox" data-b="spotFree"><span></span>Tell me when the cat leaves a piece hanging</label>

          <button class="ghost cp-reset">Reset to Coach Sonny</button>
        </section>
      </div>
    </div>`;

  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const nick = $<HTMLInputElement>('.cp-nick input');

  // The cats to choose from; the Hydra only once it has been met.
  for (const id of COACH_CATS) {
    const c = catById(id);
    const locked = id === 'hydra' && !progress.isUnlocked('hydra');
    const b = document.createElement('button');
    b.className = `cp-cat ${id} ${locked ? 'locked' : ''}`;
    b.dataset.id = id;
    b.disabled = locked;
    b.title = locked ? 'Unlocks when you reach the Hydra' : c.name;
    b.innerHTML = `<img src="${c.avatar}" alt=""><span>${locked ? '???' : c.name}</span>${locked ? `<i class="lk">${ICONS.lock}</i>` : ''}`;
    b.addEventListener('click', () => update({ who: id as CatId }, 'intro'));
    $('.cp-cats').append(b);
  }

  let lastKey: (typeof SAMPLES)[number]['key'] = 'intro';
  function speak(key: (typeof SAMPLES)[number]['key']) {
    lastKey = key;
    const L = LINES[s.personality];
    let list = L[key];
    if (key === 'mistake' && !s.explain) list = L.mistakePlain;
    if (key === 'blunder' && !s.explain) list = L.blunderPlain;
    const text = pick(list)
      .replace(/\{name\}/g, name())
      .replace('{san}', key === 'hint' ? 'Nf3' : key === 'good' ? 'Bc4' : 'Qh5')
      .replace('{piece}', 'knight')
      .replace('{sq}', 'g1')
      .replace('{cat}', 'Nora')
      .replace('{reply}', 'Nf6');
    const bubble = $('.cp-bubble');
    bubble.textContent = text;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
  }

  function render() {
    const c = catById(s.who);
    el.className = `screen coach-page ${s.who}`;
    $<HTMLImageElement>('.cp-av').src = c.avatar;
    $('.cp-name').innerHTML = `Coach <b></b> <span>${PERSONALITIES[s.personality].label}</span>`;
    $('.cp-name b').textContent = name();
    $<HTMLInputElement>('.cp-enabled').checked = s.enabled;
    el.querySelectorAll<HTMLElement>('.cp-cat').forEach((b) => b.classList.toggle('sel', b.dataset.id === s.who));
    el.querySelectorAll<HTMLElement>('.cp-pers button').forEach((b) => b.classList.toggle('sel', b.dataset.p === s.personality));
    el.querySelectorAll<HTMLElement>('.seg').forEach((g) =>
      g.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('sel', b.dataset.v === s[g.dataset.field as keyof CoachSettings])),
    );
    el.querySelectorAll<HTMLInputElement>('input[data-b]').forEach((i) => (i.checked = !!s[i.dataset.b as 'explain' | 'spotFree']));
    nick.placeholder = c.name;
    if (document.activeElement !== nick) nick.value = s.nickname;
    $('.cp-tests [data-k="good"]').hidden = CHAT_RATES[s.chattiness].good === 0;
    $('.cp-tests [data-k="hint"]').hidden = s.hints === 'off';
    $('.cp-tests [data-k="catBlunder"]').hidden = !s.spotFree;
  }

  function update(patch: Partial<CoachSettings>, say?: (typeof SAMPLES)[number]['key']) {
    s = { ...s, ...patch };
    saveCoach(s);
    render();
    if (say) speak(say);
  }

  el.querySelectorAll<HTMLElement>('.cp-tests button').forEach((b) => b.addEventListener('click', () => speak(b.dataset.k as typeof lastKey)));
  el.querySelectorAll<HTMLElement>('.cp-pers button').forEach((b) => b.addEventListener('click', () => update({ personality: b.dataset.p as Personality }, 'intro')));
  el.querySelectorAll<HTMLElement>('.seg').forEach((g) =>
    g.querySelectorAll<HTMLElement>('button').forEach((b) =>
      b.addEventListener('click', () => {
        const field = g.dataset.field as 'chattiness' | 'hints';
        update({ [field]: b.dataset.v } as Partial<CoachSettings>, field === 'hints' ? (b.dataset.v === 'off' ? undefined : 'hint') : 'good');
      }),
    ),
  );
  el.querySelectorAll<HTMLInputElement>('input[data-b]').forEach((i) =>
    i.addEventListener('change', () => update({ [i.dataset.b!]: i.checked } as Partial<CoachSettings>, i.dataset.b === 'explain' ? 'blunder' : i.checked ? 'catBlunder' : undefined)),
  );
  $<HTMLInputElement>('.cp-enabled').addEventListener('change', (e) => update({ enabled: (e.target as HTMLInputElement).checked }));
  nick.addEventListener('input', () => update({ nickname: nick.value.slice(0, 20) }));
  nick.addEventListener('change', () => speak('intro'));
  $('.cp-reset').addEventListener('click', () => update({ ...DEFAULT_COACH }, 'intro'));

  render();
  requestAnimationFrame(() => speak('intro'));
  return el;
}
