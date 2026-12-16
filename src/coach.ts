// The coach: which cat coaches you, how it talks, and how much it helps. Kept between visits.
import type { CatId } from './cats';

export type Personality = 'sleepy' | 'hype' | 'strict' | 'pirate';
export type Chattiness = 'quiet' | 'normal' | 'chatty';
export type Hints = 'three' | 'one' | 'off';

export interface CoachSettings {
  enabled: boolean;
  who: CatId;
  /** Shown as "Coach <nickname>"; empty means the cat's own name. */
  nickname: string;
  personality: Personality;
  chattiness: Chattiness;
  hints: Hints;
  /** Name the opponent's best reply when a move was a mistake. */
  explain: boolean;
  /** Speak up when the opponent leaves something hanging. */
  spotFree: boolean;
}

export const COACH_CATS: CatId[] = ['sonny', 'sonnyjr', 'nora', 'sleepy', 'lance', 'eric', 'babyeric', 'toy', 'robo', 'hydra'];

export const DEFAULT_COACH: CoachSettings = {
  enabled: true,
  who: 'sonny',
  nickname: '',
  personality: 'sleepy',
  chattiness: 'normal',
  hints: 'three',
  explain: false,
  spotFree: false,
};

const KEY = 'catchess.coach.v2';

export function coachSettings(): CoachSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw && typeof raw === 'object') {
      const s = { ...DEFAULT_COACH, ...raw } as CoachSettings;
      if (!COACH_CATS.includes(s.who)) s.who = 'sonny';
      // The coach was made weaker: older saves lose unlimited hints and the extras.
      if ((raw as { v?: number }).v !== 3) {
        s.hints = s.hints === 'off' ? 'off' : 'three';
        s.explain = false;
        s.spotFree = false;
      }
      if (!['three', 'one', 'off'].includes(s.hints)) s.hints = 'three';
      return s;
    }
  } catch {
    /* fall through */
  }
  // Before this page existed the coach only had an on/off switch.
  return { ...DEFAULT_COACH, enabled: localStorage.getItem('catchess.coach') !== 'off' };
}

export function saveCoach(s: CoachSettings) {
  localStorage.setItem(KEY, JSON.stringify({ ...s, v: 3 }));
  localStorage.setItem('catchess.coach', s.enabled ? 'on' : 'off');
}

/** Hints per game. */
export const HINT_COUNT: Record<Hints, number> = { three: 3, one: 1, off: 0 };
/** How often the coach points out a piece the cat left hanging (when that option is on). */
export const SPOT_FREE_RATE = 0.5;

/** How often each kind of comment is made. */
export const CHAT_RATES: Record<Chattiness, { good: number; inaccuracy: boolean }> = {
  quiet: { good: 0, inaccuracy: false },
  normal: { good: 0.45, inaccuracy: true },
  chatty: { good: 0.9, inaccuracy: true },
};

export const PERSONALITIES: Record<Personality, { label: string; blurb: string }> = {
  sleepy: { label: 'Sleepy', blurb: 'Few words, slow blinks, surprisingly sharp.' },
  hype: { label: 'Hype', blurb: 'Your biggest fan. Lots of exclamation marks.' },
  strict: { label: 'Strict', blurb: 'No nonsense. Tells you exactly what went wrong.' },
  pirate: { label: 'Pirate', blurb: 'Arr. Treats every pawn like buried treasure.' },
};

/**
 * What the coach says. {san} = your move, {piece}/{sq} = the piece a hint points at, {cat} = the opponent, {reply} = their best answer,
 * {name} = the coach's name. Lines with {reply} are swapped for the "plain" ones when explaining is off.
 */
export interface CoachLines {
  intro: string[];
  introHydra: string[];
  busy: string[];
  on: string[];
  off: string[];
  good: string[];
  inaccuracy: string[];
  mistake: string[];
  mistakePlain: string[];
  blunder: string[];
  blunderPlain: string[];
  catBlunder: string[];
  thinking: string[];
  hint: string[];
  noHints: string[];
  outOfHints: string[];
  over: string[];
}

export const LINES: Record<Personality, CoachLines> = {
  sleepy: {
    intro: ['*yawn* Hi. I am {name}. I will watch your moves and tell you how they look.', 'Coach {name} here. Press Hint if you get stuck. I will be... right here. Napping.'],
    introHydra: ['The Hydra. Oh no. Ok. Stay calm, think before every move, and press Hint if you get stuck.'],
    busy: ['I am a little busy playing you right now. No hints from me. *yawns*'],
    on: ['Ok. I am watching. Mostly.'],
    off: ['Fine. I will just nap then. Press Hint if you need me.'],
    good: ['{san}. Good move. *slow blink*', 'Mm. {san} is solid.', 'Nice. I would have played that. Eventually.', 'That works.', '{san}. Yeah. Good.'],
    inaccuracy: ['{san} is ok, but there was something better.', 'Hm. Not quite. Look around a little more next time.', '{san}. Close, but not the best.'],
    mistake: ['Careful. After {san}, {cat} can play {reply}.', '{san} gives {cat} a chance. Watch out for {reply}.', 'Ooh. That one costs you a bit. {reply} is coming.'],
    mistakePlain: ['Careful. {san} gives {cat} a chance.', 'Ooh. That one costs you a bit.'],
    blunder: ['*wakes up* Oh no. {san} lets {cat} play {reply}.', 'That hangs something. {cat} can play {reply}.', '{san}?? Look at {reply}. Check what is attacked before you move.'],
    blunderPlain: ['*wakes up* Oh no. {san} was a big mistake.', '{san}?? Check what is attacked before you move.'],
    catBlunder: ['{cat} just made a mistake. Look for something free.', 'Ooh. {cat} left something hanging. Look at every capture.', '*ears perk up* {cat} slipped. There is something good for you here.'],
    thinking: ['*stretches* ...let me look.'],
    hint: ['*yawns* ...your {piece} on {sq}. Do something with it.', 'Look at your {piece}. Mm. That one.', 'I would move the {piece} on {sq}. Where to? ...you figure it out. *naps*'],
    noHints: ['Hints are off. You can do this. *goes back to sleep*'],
    outOfHints: ['That was your last hint. You are on your own now. I believe in you. Zzz.'],
    over: ['The game is over. Take a nap. You earned it.'],
  },
  hype: {
    intro: ['LET\'S GOOO! Coach {name} is HERE and you are going to CRUSH this!', 'Hi hi hi! I am {name}, your number one fan! Every move, I am cheering!'],
    introHydra: ['THE HYDRA?! Ok ok ok. Deep breaths. You beat everyone else. You can do THIS!'],
    busy: ['I can\'t coach you, I\'m playing you! But secretly I\'m still cheering. A little.'],
    on: ['I\'M BACK! Let\'s do this!'],
    off: ['Ok, I\'ll cheer quietly! Hint button if you need me!'],
    good: ['{san}!! YES! Beautiful!', 'WOW. {san}. Chef\'s kiss!', 'That\'s my player! {san} is great!', 'Ooh, {san}! Love it!', 'Big brain move! {san}!'],
    inaccuracy: ['{san} is fine! There was a tiny bit better, but keep going!', 'Almost perfect! Next time look for something even better!'],
    mistake: ['Oops! After {san}, {cat} has {reply}. You\'ve got this though!', 'Uh oh, watch out for {reply}! Shake it off!'],
    mistakePlain: ['Oops! {san} gives {cat} a chance. Shake it off!'],
    blunder: ['NOOO! {san} lets {cat} play {reply}! It\'s ok, comebacks are the best part!', 'Oh no oh no! {reply} is coming! Stay strong!'],
    blunderPlain: ['NOOO! {san} was a big oops! Comebacks are the best part!'],
    catBlunder: ['WAIT! {cat} messed up! Something is FREE! Find it!', 'OMG {cat} slipped! Look for a capture!'],
    thinking: ['Ooh ooh, let me look!'],
    hint: ['Your {piece} on {sq} wants to PARTY! Find its move!', 'Psst! The {piece} on {sq}! You got this!', 'That {piece} on {sq} is your MVP right now!'],
    noHints: ['Hints are off, but you don\'t need them! You\'re a STAR!'],
    outOfHints: ['That was the last hint! But you\'re ready! GO GO GO!'],
    over: ['Game over! Whatever happened, I\'m SO proud of you!'],
  },
  strict: {
    intro: ['Coach {name}. Sit up straight. Every move gets a grade.', '{name} here. Think first. Move second. No exceptions.'],
    introHydra: ['The Hydra. Focus. Check every capture and every check, for both sides, every move.'],
    busy: ['I am your opponent today. Coaching is suspended.'],
    on: ['Coaching resumed. Pay attention.'],
    off: ['Comments off. The Hint button still works. Use it sparingly.'],
    good: ['{san}. Correct.', '{san}. Acceptable.', 'Good. {san} was the right idea.', 'Fine. Keep that standard.'],
    inaccuracy: ['{san} is imprecise. There was a better move.', 'Not the best. Calculate more carefully.'],
    mistake: ['Mistake. After {san}, {cat} plays {reply}.', '{san} is wrong. {reply} punishes it.'],
    mistakePlain: ['Mistake. {san} gives {cat} an advantage.'],
    blunder: ['Blunder. {san} allows {reply}. Check what is attacked before you move.', '{san}?? {reply} wins material. Unacceptable.'],
    blunderPlain: ['Blunder. {san} loses material. Check what is attacked before you move.'],
    catBlunder: ['{cat} has blundered. Punish it.', 'Something is undefended. Find it.'],
    thinking: ['Analysing.'],
    hint: ['Your {piece} on {sq}. Find the move yourself.', 'Consider the {piece} on {sq}. Calculate.', 'The {piece} on {sq}. That is all you get.'],
    noHints: ['Hints are disabled. Think for yourself.'],
    outOfHints: ['No hints remaining. You have been taught enough.'],
    over: ['The game is over. Review it. Learn from it.'],
  },
  pirate: {
    intro: ['Ahoy! Cap\'n {name} at yer service. Let\'s plunder some pieces!', 'Arr, I be {name}. Press Hint if ye be lost at sea.'],
    introHydra: ['The Hydra! A three-headed sea beast! Steady the ship, matey.'],
    busy: ['Arr, I be sailin\' against ye today. No treasure maps from me!'],
    on: ['Back on deck! Arr!'],
    off: ['I\'ll be in me hammock. Ring the Hint bell if ye need me.'],
    good: ['{san}! Shiver me timbers, a fine move!', 'Arr, {san} be worth its weight in gold.', 'Yo ho! {san}!', 'A proper pirate move, {san}.'],
    inaccuracy: ['{san} be fine, but there was more treasure to be had.', 'Close, matey. Not the best course though.'],
    mistake: ['Arr, careful! After {san}, {cat} has {reply}.', 'Ye left the hatch open. Watch for {reply}.'],
    mistakePlain: ['Arr, {san} sprung a small leak.'],
    blunder: ['MAN OVERBOARD! {san} lets {cat} play {reply}!', 'Blimey! {reply} be comin\' for yer loot!'],
    blunderPlain: ['MAN OVERBOARD! {san} was a terrible blunder!'],
    catBlunder: ['Treasure ahoy! {cat} left somethin\' unguarded!', 'Arr, {cat} dropped their loot. Grab it!'],
    thinking: ['Checkin\' me map...'],
    hint: ['Arr, yer {piece} on {sq} knows where the treasure be.', 'Me parrot squawks about yer {piece} on {sq}.', 'The {piece} on {sq}, matey. The map ends there.'],
    noHints: ['No maps on this voyage. Trust yer compass!'],
    outOfHints: ['That were the last map. Yer a real pirate now!'],
    over: ['The voyage be over. Count yer doubloons!'],
  },
};
