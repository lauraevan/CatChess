// The coach: which cat coaches you, how it talks, and how much it helps. Kept between visits.
import type { CatId } from './cats';

export type Personality = 'sleepy' | 'hype' | 'strict' | 'pirate' | 'professor' | 'grandma' | 'gamer' | 'robot' | 'chef';
export type Chattiness = 'quiet' | 'normal' | 'chatty';
export type Hints = 'unlimited' | 'three' | 'one' | 'off';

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
  /** Opening tips (develop, castle, don't bring the queen out early). */
  tips: boolean;
  /** A gambit from the library to practise: hints follow its book moves. */
  study: string | null;
}

export const COACH_CATS: CatId[] = ['sonny', 'sonnyjr', 'nora', 'sleepy', 'lance', 'eric', 'babyeric', 'toy', 'robo', 'hydra'];

export const DEFAULT_COACH: CoachSettings = {
  enabled: true,
  who: 'sonny',
  nickname: '',
  personality: 'sleepy',
  chattiness: 'normal',
  hints: 'unlimited',
  explain: true,
  spotFree: true,
  tips: true,
  study: null,
};

const KEY = 'catchess.coach.v2';

export function coachSettings(): CoachSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw && typeof raw === 'object') {
      const s = { ...DEFAULT_COACH, ...raw } as CoachSettings;
      if (!COACH_CATS.includes(s.who)) s.who = 'sonny';
      // The coach rework: older saves get the new teaching coach (unlimited hints and explanations).
      if ((raw as { v?: number }).v !== 4) {
        s.hints = 'unlimited';
        s.explain = true;
        s.spotFree = true;
        s.tips = true;
      }
      if (!['unlimited', 'three', 'one', 'off'].includes(s.hints)) s.hints = 'unlimited';
      if (!(s.personality in PERSONALITIES)) s.personality = 'sleepy';
      return s;
    }
  } catch {
    /* fall through */
  }
  // Before this page existed the coach only had an on/off switch.
  return { ...DEFAULT_COACH, enabled: localStorage.getItem('catchess.coach') !== 'off' };
}

export function saveCoach(s: CoachSettings) {
  localStorage.setItem(KEY, JSON.stringify({ ...s, v: 4 }));
  localStorage.setItem('catchess.coach', s.enabled ? 'on' : 'off');
}

/** Hints per game. */
export const HINT_COUNT: Record<Hints, number> = { unlimited: Infinity, three: 3, one: 1, off: 0 };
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
  professor: { label: 'Professor', blurb: 'Explains the theory behind every move. Loves a footnote.' },
  grandma: { label: 'Grandma', blurb: 'Warm, patient and proud of you. Has biscuits.' },
  gamer: { label: 'Gamer', blurb: 'Talks like a streamer. GG, clutch, no cap.' },
  robot: { label: 'Robot', blurb: 'Beep. Precise numbers. Zero feelings. (Some feelings.)' },
  chef: { label: 'Chef', blurb: 'Every move is a recipe. Every blunder is a burnt soufflé.' },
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
  /** The second press of Hint: the move itself. {move} */
  hintMove: string[];
  /** The third press: why. {why} */
  why: string[];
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
    hintMove: ['*opens one eye* {move}. Play that.', 'Mm... {move}. Then nap.'],
    why: ['Because {why}. *yawn*', 'Why? {why}. Now let me sleep.'],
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
    hintMove: ['PLAY {move}!! Trust me!!', '{move}! That\'s the one! LET\'S GO!'],
    why: ['Because {why}!! HUGE!', 'Here\'s why: {why}! Big brain!'],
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
    hintMove: ['{move}. Play it.', 'The move is {move}.'],
    why: ['Reason: {why}.', 'Because {why}. Remember it.'],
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
    hintMove: ['Arr, {move} be the course!', 'X marks the spot: {move}!'],
    why: ['Because {why}, matey!', 'Arr, {why}. That be the treasure.'],
  },
  professor: {
    intro: ['Good day. Professor {name}. Today\'s lecture: not losing to a cat.', 'Professor {name} here. Press Hint for a nudge, then again for the move, then again for the theory.'],
    introHydra: ['The Hydra. A fascinating specimen. Three heads, one plan: your defeat. Let us study it.'],
    busy: ['I am conducting fieldwork as your opponent today. Office hours are cancelled.'],
    on: ['Lecture resumed.'],
    off: ['Very well. I shall take notes silently. Hint remains available.'],
    good: ['{san}. Textbook.', '{san}: a principled move. Full marks.', 'Excellent. {san} follows the theory.', 'Mm, {san}. Steinitz would approve.'],
    inaccuracy: ['{san} is playable, but a stronger continuation existed.', 'A minor imprecision. Look for forcing moves first: checks, captures, threats.'],
    mistake: ['A mistake. After {san}, {cat} has {reply}.', '{san} allows {reply}. Note it for your revision.'],
    mistakePlain: ['A mistake. {san} gives {cat} the initiative.'],
    blunder: ['A blunder, I am afraid. {san} allows {reply}.', '{san}?? The refutation is {reply}. Always check what your move leaves undefended.'],
    blunderPlain: ['A blunder, I am afraid. {san} drops material.'],
    catBlunder: ['Observe: {cat} has erred. Something is undefended. Find it.', 'A teaching moment: {cat} left a piece loose. Captures first.'],
    thinking: ['Consulting the literature...'],
    hint: ['Consider your {piece} on {sq}.', 'Your {piece} on {sq} has the key move.', 'Examine the {piece} on {sq}. Forcing moves first.'],
    noHints: ['Hints are disabled. Independent study builds character.'],
    outOfHints: ['That concludes the hints for today\'s session.'],
    over: ['Class dismissed. Review the game: that is where the learning happens.'],
    hintMove: ['The answer is {move}.', 'Theory says {move}.'],
    why: ['Because {why}.', 'The reasoning: {why}.'],
  },
  grandma: {
    intro: ['Hello sweetheart! It\'s Grandma {name}. Take your time, there are biscuits.', 'Oh, you\'re playing chess! Grandma {name} is right here if you need a hint, dear.'],
    introHydra: ['Oh my, the Hydra. Three heads! Wrap up warm and think carefully, dear.'],
    busy: ['Grandma is playing you today, dear! No hints, but I still love you.'],
    on: ['Grandma\'s back, dear.'],
    off: ['I\'ll knit quietly. Press Hint if you need me, sweetheart.'],
    good: ['{san}! Oh, well done, dear!', 'What a clever move. {san}! I\'m so proud.', '{san}. You get an extra biscuit for that one.', 'Lovely, sweetheart. {san}.'],
    inaccuracy: ['{san} is alright, dear. There was something a little better.', 'Not bad at all! Just look around the board a bit more.'],
    mistake: ['Oh dear. After {san}, {cat} can play {reply}. Don\'t worry.', 'Careful, sweetheart. {reply} is coming.'],
    mistakePlain: ['Oh dear, {san} wasn\'t the best. Never mind!'],
    blunder: ['Oh no, dear. {san} lets {cat} play {reply}. Chin up!', 'Oh sweetheart. {reply}. Have a biscuit and keep going.'],
    blunderPlain: ['Oh no, dear. {san} was a big slip. Chin up!'],
    catBlunder: ['Ooh, {cat} made a little mistake, dear. Something\'s free!', 'Look, dear! {cat} left something unguarded.'],
    thinking: ['Let me find my glasses...'],
    hint: ['Try your {piece} on {sq}, dear.', 'What about the {piece} on {sq}, sweetheart?', 'Grandma would look at that {piece} on {sq}.'],
    noHints: ['Hints are off, dear, but you\'re doing wonderfully.'],
    outOfHints: ['That was the last hint, sweetheart. You can do it!'],
    over: ['All done! Win or lose, Grandma\'s proud of you.'],
    hintMove: ['Play {move}, dear.', 'I think {move} is the one, sweetheart.'],
    why: ['Because {why}, dear.', 'You see, {why}. Clever, isn\'t it?'],
  },
  gamer: {
    intro: ['Yo chat, {name} here. We\'re about to cook this cat. Hint button = free buffs.', 'GG EZ incoming. {name} on comms. Spam Hint if you need intel.'],
    introHydra: ['Final boss fight. Three-phase raid. Lock in.'],
    busy: ['Can\'t coach, I\'m the enemy team this round. No ghosting.'],
    on: ['Comms back on.'],
    off: ['Muting mic. Hint still works.'],
    good: ['{san}? Cracked. No cap.', 'W move. {san}.', '{san} is actually goated.', 'Clean. {san}. Chat is going crazy.'],
    inaccuracy: ['{san} is mid. There was a better line.', 'Kinda throwing, not gonna lie. Look for better.'],
    mistake: ['Bro. After {san}, {cat} has {reply}.', '{san} is a misplay. Watch {reply}.'],
    mistakePlain: ['{san} is a misplay. Reset and focus.'],
    blunder: ['MASSIVE THROW. {san} lets {cat} hit {reply}.', '{san}?? Bro just fed. {reply} incoming.'],
    blunderPlain: ['MASSIVE THROW. {san} just fed material.'],
    catBlunder: ['{cat} just threw. Free loot on the board!', 'Enemy misplay! Go farm that piece.'],
    thinking: ['Loading...'],
    hint: ['Your {piece} on {sq} has the play.', 'Check the {piece} on {sq}. That\'s the carry.', '{piece} on {sq}. Clutch potential.'],
    noHints: ['Hints disabled. Raw skill only. Respect.'],
    outOfHints: ['Out of buffs. Clutch it yourself.'],
    over: ['GG. Check the replay, that\'s how you rank up.'],
    hintMove: ['Play {move}. Trust.', '{move}. That\'s the meta.'],
    why: ['Because {why}. Easy.', 'Big brain: {why}.'],
  },
  robot: {
    intro: ['GREETINGS. I AM COACH-UNIT {name}. HINT PROTOCOL: PRESS UP TO 3 TIMES PER POSITION.', 'BEEP. {name} ONLINE. ANALYSING YOUR CHESS. RESISTANCE IS FUTILE.'],
    introHydra: ['WARNING. MULTI-HEADED THREAT DETECTED. RAISING CAUTION TO MAXIMUM.'],
    busy: ['ERROR: COACH IS OPPONENT. COACHING DISABLED.'],
    on: ['COACHING MODULE: ONLINE.'],
    off: ['COACHING MODULE: STANDBY. HINT FUNCTION AVAILABLE.'],
    good: ['{san}: OPTIMAL. BEEP.', 'MOVE {san} ACCEPTED. QUALITY: HIGH.', '{san}. CALCULATIONS AGREE.', 'POSITIVE RESULT: {san}.'],
    inaccuracy: ['{san}: SUBOPTIMAL BY A SMALL MARGIN.', 'IMPRECISION DETECTED. SEARCH DEEPER.'],
    mistake: ['ERROR. AFTER {san}, {cat} EXECUTES {reply}.', '{san} PERMITS {reply}. ADJUSTING EXPECTATIONS.'],
    mistakePlain: ['ERROR. {san} REDUCES WINNING PROBABILITY.'],
    blunder: ['CRITICAL ERROR. {san} ALLOWS {reply}.', 'ALERT. ALERT. {reply} IS NOW POSSIBLE.'],
    blunderPlain: ['CRITICAL ERROR. {san} LOSES MATERIAL.'],
    catBlunder: ['ANOMALY: {cat} HAS ERRED. UNDEFENDED UNIT DETECTED.', 'OPPORTUNITY DETECTED. SCAN ALL CAPTURES.'],
    thinking: ['PROCESSING...'],
    hint: ['RECOMMENDED UNIT: {piece} ON {sq}.', 'FOCUS SENSORS ON {piece} AT {sq}.', 'THE {piece} ON {sq} HAS THE SOLUTION.'],
    noHints: ['HINT FUNCTION DISABLED BY USER.'],
    outOfHints: ['HINT SUPPLY DEPLETED.'],
    over: ['GAME TERMINATED. REVIEW DATA FOR IMPROVEMENT.'],
    hintMove: ['EXECUTE {move}.', 'OPTIMAL MOVE: {move}.'],
    why: ['REASON: {why}.', 'LOGIC: {why}. BEEP.'],
  },
  chef: {
    intro: ['Bonjour! Chef {name} in the kitchen. Today we cook this cat.', 'Chef {name} here. Press Hint for a taste, again for the recipe, again for the secret.'],
    introHydra: ['The Hydra! A three-course meal. Sharpen your knives.'],
    busy: ['I am the main course today, chef. No recipes from me.'],
    on: ['Back in the kitchen!'],
    off: ['I will simmer quietly. The Hint bell still rings.'],
    good: ['{san}! Magnifique!', 'Mwah! {san} is perfectly seasoned.', '{san}. Michelin star move.', 'Délicieux. {san}.'],
    inaccuracy: ['{san} needs a little more salt. There was better.', 'Close, but slightly undercooked.'],
    mistake: ['Non non non. After {san}, {cat} has {reply}.', '{san} leaves the oven open. {reply} is coming.'],
    mistakePlain: ['Non non. {san} burnt the sauce a little.'],
    blunder: ['DISASTER! {san} lets {cat} play {reply}! The soufflé has collapsed!', 'Mon dieu! {reply}! Who cooked this?!'],
    blunderPlain: ['DISASTER! {san} burnt the whole dish!'],
    catBlunder: ['{cat} dropped an ingredient! Grab it!', 'Something is left out on the counter. Take it!'],
    thinking: ['Tasting the position...'],
    hint: ['The secret ingredient: your {piece} on {sq}.', 'Cook with the {piece} on {sq}.', 'Start with the {piece} on {sq}, chef.'],
    noHints: ['No recipes today. Cook from the heart!'],
    outOfHints: ['That was the last recipe card. Improvise!'],
    over: ['Service is over. Taste your game again in review.'],
    hintMove: ['The recipe: {move}.', 'Chef says: {move}!'],
    why: ['Because {why}. Bon appétit!', 'The secret: {why}.'],
  },
};
