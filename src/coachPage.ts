// The Coach page: pick which cat coaches you and how it talks, with a live preview.
import { catById, type CatId } from './cats';
import { CHAT_RATES, COACH_CATS, coachSettings, DEFAULT_COACH, LINES, PERSONALITIES, saveCoach, type Chattiness, type CoachSettings, type Hints, type Personality } from './coach';
import * as progress from './progress';
import { ICONS } from './icons';
import { Chess } from 'chess.js';
import { Board } from './board';
import { GAMBITS, gambitById, type Gambit } from './gambits';
import { LESSONS, type Lesson } from './lessons';
import { explainMove, joinReasons } from './teach';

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

export function renderCoachPage(): { el: HTMLElement; cleanup: () => void } {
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
      <a class="hcard cp-learn" href="#learn">${ICONS.cap}<span><b>Teaching sessions</b><small>Your coach's full course: lessons, puzzles and practice, from the basics to attacking chess.</small></span><i>›</i></a>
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

          <h2>Hints <small>(press once for the piece, twice for the move, three times for why)</small></h2>
          ${seg<Hints>('hints', [
            ['unlimited', 'Unlimited', 'As many hints as you like'],
            ['three', '3 per game', 'Three hints each game'],
            ['one', '1 per game', 'One hint each game'],
            ['off', 'Off', 'No hints at all'],
          ])}

          <h2>Extras</h2>
          <label class="cp-switch"><input type="checkbox" data-b="explain"><span></span>Teach me: explain why moves are good or bad, and what was better</label>
          <label class="cp-switch"><input type="checkbox" data-b="spotFree"><span></span>Tell me when the cat leaves a piece hanging</label>
          <label class="cp-switch"><input type="checkbox" data-b="tips"><span></span>Opening tips (develop, castle, don't rush the queen)</label>

          <button class="ghost cp-reset">Reset to Coach Sonny</button>
        </section>
      </div>

      <section class="hcard learn">
        <div class="learn-head">
          <h2>${ICONS.bulb}Learn with the coach</h2>
          <div class="learn-tabs"><button data-t="gambits" class="sel">Gambit Academy</button><button data-t="lessons">Lessons</button></div>
        </div>
        <div class="learn-body">
          <div class="learn-list"></div>
          <div class="learn-view">
            <div class="lv-board"></div>
            <div class="lv-ctl"><button class="ghost lv-first" title="Start">«</button><button class="ghost lv-prev" title="Back">‹</button><button class="ghost lv-next" title="Next move">›</button><button class="ghost lv-last" title="End">»</button></div>
          </div>
          <div class="learn-info"></div>
        </div>
      </section>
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
    el.querySelectorAll<HTMLInputElement>('input[data-b]').forEach((i) => (i.checked = !!s[i.dataset.b as 'explain' | 'spotFree' | 'tips']));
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

  // ---------- Learn: gambits and lessons on a little board ----------
  const board = new Board($('.lv-board'), { destinations: () => [], isPromotion: () => false, onMove: () => {} });
  board.setInteractive(null);
  let tab: 'gambits' | 'lessons' = 'gambits';
  let gambit: Gambit = gambitById(s.study) ?? GAMBITS[0];
  let lesson: Lesson = LESSONS[0];
  let ply = 0;
  const info = $('.learn-info');
  const list = $('.learn-list');

  const voice = (t: string) => {
    // The coach reads the idea in its own voice: just its name in front.
    const b = $('.cp-bubble');
    b.textContent = t;
    b.classList.remove('pop');
    void b.offsetWidth;
    b.classList.add('pop');
  };

  function drawGambit() {
    const c = new Chess();
    for (const m of gambit.moves.slice(0, ply)) c.move(m);
    const last = c.history({ verbose: true }).at(-1);
    board.setOrientation(gambit.side);
    board.setPosition(c.fen(), { lastMove: last ? [last.from, last.to] : null, animate: true });
    // The next move of the line, as an arrow.
    const nx = ply < gambit.moves.length ? new Chess(c.fen()).move(gambit.moves[ply]) : null;
    board.setReviewMarks(nx ? [nx.from, nx.to] : null, null);
    const moveList = gambit.moves
      .map((m, i) => `${i % 2 === 0 ? `<i>${i / 2 + 1}.</i>` : ''}<button class="lm ${i === ply - 1 ? 'on' : ''} ${(i % 2 === 0 ? 'w' : 'b') === gambit.side ? 'mine' : ''}" data-i="${i + 1}">${m}</button>`)
      .join('');
    const note = ply > 0 ? gambit.notes[ply - 1] : null;
    const why = last && !note ? joinReasons(explainMove(new Chess(last.before).fen(), last.lan, (last.color === gambit.side ? undefined : { mine: 'their', theirs: 'your' }))) : null;
    const studying = s.study === gambit.id;
    info.innerHTML = `
      <div class="gi-top"><b>${gambit.name}</b><span class="tag ${gambit.side}">${gambit.side === 'w' ? 'White' : 'Black'}</span><span class="tag lvl">${gambit.level}</span></div>
      <div class="gi-vs">Against ${gambit.vs}</div>
      <div class="gi-moves">${moveList}</div>
      <div class="gi-note">${ply === 0 ? `<b>Idea:</b> ${gambit.idea}` : note ? `<b>${last!.san}:</b> ${note}` : `<b>${last!.san}:</b> ${why?.replace(/^it /, 'It ')}.`}</div>
      <ul class="gi-plans">${gambit.plans.map((x) => `<li>${x}</li>`).join('')}</ul>
      ${gambit.trap ? `<div class="gi-trap"><b>⚠ Trap:</b> ${gambit.trap}</div>` : ''}
      <div class="gi-acts">
        <button class="${studying ? 'ghost' : 'primary'} gi-study">${studying ? '✓ Practising this' : 'Practise this gambit'}</button>
        <a class="ghost gi-play" href="#cats">Play it now</a>
      </div>
      <small class="gi-help">While you practise, the coach's hints follow this gambit's book moves and explain each one.</small>`;
    info.querySelectorAll<HTMLElement>('.lm').forEach((b) => b.addEventListener('click', () => ((ply = +b.dataset.i!), drawGambit())));
    info.querySelector('.gi-study')!.addEventListener('click', () => {
      update({ study: studying ? null : gambit.id });
      if (!studying) voice(`${name()}: Great choice. In your games I will steer you into the ${gambit.name}. Press Hint for the book move.`);
      drawGambit();
    });
    info.querySelector('.gi-play')!.addEventListener('click', () => {
      localStorage.setItem('catchess.color', gambit.side);
      if (s.study !== gambit.id) update({ study: gambit.id });
    });
    list.querySelectorAll<HTMLElement>('.li').forEach((b) => b.classList.toggle('sel', b.dataset.id === gambit.id));
  }

  let shown = false;
  function drawLesson() {
    const c = new Chess(lesson.fen);
    board.setOrientation(c.turn());
    if (!shown) {
      board.setPosition(lesson.fen, { animate: true });
      board.setReviewMarks(null, null);
    } else {
      const mv = c.move({ from: lesson.move.slice(0, 2), to: lesson.move.slice(2, 4), promotion: lesson.move[4] });
      board.setPosition(c.fen(), { lastMove: [mv.from, mv.to], animate: true });
      board.setReviewMarks(null, null);
    }
    const san = new Chess(lesson.fen).move({ from: lesson.move.slice(0, 2), to: lesson.move.slice(2, 4), promotion: lesson.move[4] }).san;
    info.innerHTML = `
      <div class="gi-top"><b>${lesson.title}</b><span class="tag lvl">${lesson.group}</span></div>
      <div class="gi-note">${lesson.text}</div>
      <div class="gi-q">${shown ? `<b>${san}!</b> ${lesson.after}` : `<b>Your turn:</b> ${new Chess(lesson.fen).turn() === 'w' ? 'White' : 'Black'} to move. Can you find it?`}</div>
      <div class="gi-acts"><button class="primary ls-show">${shown ? 'Reset' : 'Show the move'}</button>${shown ? '' : '<button class="ghost ls-hint">Hint</button>'}<button class="ghost ls-next">Next lesson ›</button></div>`;
    info.querySelector('.ls-show')!.addEventListener('click', () => ((shown = !shown), drawLesson()));
    info.querySelector('.ls-hint')?.addEventListener('click', () => {
      board.setReviewMarks(null, { sq: lesson.move.slice(0, 2), cls: 'hintsq', symbol: '?' });
      voice(`${name()}: Look at the piece on ${lesson.move.slice(0, 2)}.`);
    });
    info.querySelector('.ls-next')!.addEventListener('click', () => {
      lesson = LESSONS[(LESSONS.indexOf(lesson) + 1) % LESSONS.length];
      shown = false;
      drawLesson();
    });
    list.querySelectorAll<HTMLElement>('.li').forEach((b) => b.classList.toggle('sel', b.dataset.id === lesson.id));
  }

  function drawList() {
    el.querySelectorAll<HTMLElement>('.learn-tabs button').forEach((b) => b.classList.toggle('sel', b.dataset.t === tab));
    $('.lv-ctl').hidden = tab !== 'gambits';
    if (tab === 'gambits') {
      list.innerHTML = (['w', 'b'] as const)
        .map((side) => `<div class="ll-h">${side === 'w' ? 'As White' : 'As Black'}</div>` + GAMBITS.filter((g) => g.side === side).map((g) => `<button class="li" data-id="${g.id}"><b>${g.name}</b><small>${g.level}${s.study === g.id ? ' · practising' : ''}</small></button>`).join(''))
        .join('');
      list.querySelectorAll<HTMLElement>('.li').forEach((b) =>
        b.addEventListener('click', () => {
          gambit = gambitById(b.dataset.id)!;
          ply = 0;
          drawGambit();
          voice(`${name()}: The ${gambit.name}. ${gambit.idea}`);
        }),
      );
      drawGambit();
    } else {
      const groups = [...new Set(LESSONS.map((l) => l.group))];
      list.innerHTML = groups.map((g) => `<div class="ll-h">${g}</div>` + LESSONS.filter((l) => l.group === g).map((l) => `<button class="li" data-id="${l.id}"><b>${l.title}</b></button>`).join('')).join('');
      list.querySelectorAll<HTMLElement>('.li').forEach((b) =>
        b.addEventListener('click', () => {
          lesson = LESSONS.find((l) => l.id === b.dataset.id)!;
          shown = false;
          drawLesson();
        }),
      );
      drawLesson();
    }
  }
  el.querySelectorAll<HTMLElement>('.learn-tabs button').forEach((b) => b.addEventListener('click', () => ((tab = b.dataset.t as typeof tab), drawList())));
  const step = (to: number) => {
    ply = Math.max(0, Math.min(gambit.moves.length, to));
    drawGambit();
  };
  $('.lv-first').addEventListener('click', () => step(0));
  $('.lv-prev').addEventListener('click', () => step(ply - 1));
  $('.lv-next').addEventListener('click', () => step(ply + 1));
  $('.lv-last').addEventListener('click', () => step(gambit.moves.length));
  drawList();

  render();
  requestAnimationFrame(() => speak('intro'));
  return { el, cleanup: () => board.destroy() };
}
