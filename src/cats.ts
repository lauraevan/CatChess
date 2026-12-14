import type { Style } from './engine/brain';

export type CatId = 'nora' | 'lance' | 'sonny' | 'eric' | 'hydra';
export type HeadId = 'nora' | 'lance' | 'eric';

/** Things that make a cat talk during a game. */
export type ChatEvent =
  | 'intro'
  | 'start'
  | 'catCapture'
  | 'playerCapture'
  | 'catCheck'
  | 'playerCheck'
  | 'playerBlunder'
  | 'catBlunder'
  | 'catWinning'
  | 'catLosing'
  | 'idle'
  | 'win'
  | 'lose'
  | 'draw'
  | 'resign';

/** A line of dialogue. The Hydra's lines say which head is talking. */
export interface Line {
  text: string;
  head?: HeadId | 'all';
}

export interface Cat {
  id: CatId;
  name: string;
  elo: number;
  photo: string;
  /** Small round picture (the Hydra's full art is too wide for a circle). */
  avatar: string;
  tagline: string;
  bio: string;
  style: Style;
  /** Used if the style's engine cannot run (Maia failing to load). */
  backup: Style;
  /** How long the cat "thinks" before moving, in ms (min, max). */
  think: [number, number];
  lines: Record<ChatEvent, (string | Line)[]>;
}

// BASE_URL comes from Vite; the Node calibration script has no Vite, so fall back to '/'.
const BASE: string = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
const p = (id: string) => `${BASE}cats/${id}.jpg`;

export const CATS: Cat[] = [
  {
    id: 'nora',
    name: 'Nora',
    elo: 300,
    photo: p('nora'),
    avatar: p('nora'),
    tagline: 'Chaotic. Excited. Has never once thought before moving.',
    bio: 'Nora learned chess yesterday by knocking the pieces off the table. She thinks the horsey is the best piece because it jumps.',
    style: { kind: 'maia', elo: 730, temperature: 1, slip: 0.12 },
    backup: { kind: 'beginner', grab: 0.85, look: 0.45, mateSeen: 0.6, noise: 55 },
    think: [1600, 4200],
    lines: {
      intro: ['hi!! hi!!! are we playing?? we are playing!!', 'i brought my favorite piece. it is the horsey.'],
      start: ['ok go go go go', 'zoomies activated', 'i am going to win (i think)'],
      catCapture: ['MINE', 'ooh what is this. i will take it', 'got one!!!', '*knocks your piece off the table*'],
      playerCapture: ['hey!! that was mine', 'wait where did it go', 'rude. extremely rude.', 'ok that is fine i have more'],
      catCheck: ['check!! is that good? i think it is good', 'boop your king'],
      playerCheck: ['why is my king being yelled at', 'eek'],
      playerBlunder: ['ooh is that free?? is it for me?', 'a present!!'],
      catBlunder: ['oops', 'that was the plan. probably.', 'i was distracted by a bird'],
      catWinning: ['am i winning?? i feel like i am winning', 'this is the best game ever'],
      catLosing: ['i would like a snack now', 'is the game almost over', 'can we play hide and seek instead'],
      idle: ['are you asleep', 'hello?? it is your turn', '*sits on the board*'],
      win: ['I WON?? I WON!!! zoomies time', 'yay!! the horsey did it!!'],
      lose: ['good game!! again again again', 'ok you win. can i have a treat'],
      draw: ['nobody won? that is so silly', 'we both win!!'],
      resign: ['you gave up?? yay i win!!'],
    },
  },
  {
    id: 'lance',
    name: 'Lance',
    elo: 550,
    photo: p('lance'),
    avatar: p('lance'),
    tagline: 'Calm, smug, and confidently wrong.',
    bio: 'Lance has the energy of someone who has read the first page of a chess book and skimmed the rest. Every blunder was intentional. Just ask him.',
    style: { kind: 'maia', elo: 1000, temperature: 1 },
    backup: { kind: 'attention', depth: 6, notice: 0.21, noticeSalient: 0.55, temperature: 60 },
    think: [2000, 5200],
    lines: {
      intro: ['Ah. A challenger. How quaint.', 'I suppose I could spare you a game.'],
      start: ['Let us begin. Try to keep up.', 'I have already seen how this ends.'],
      catCapture: ['As expected.', 'I will be keeping this.', 'Calculated.'],
      playerCapture: ['I allowed that.', 'A sacrifice. You would not understand.', 'Interesting. Wrong, but interesting.'],
      catCheck: ['Check. Obviously.', 'Your king seems nervous.'],
      playerCheck: ['Bold of you.', 'I saw that coming. I simply chose not to stop it.'],
      playerBlunder: ['Are you sure about that?', 'Thank you for your donation.'],
      catBlunder: ['I meant to do that.', 'Part of the plan.', 'You will see why in twelve moves.'],
      catWinning: ['This is going exactly as I imagined.', 'You may resign whenever you like.'],
      catLosing: ['I am simply letting you have some fun.', 'The position is complicated.', 'This is a strategic retreat.'],
      idle: ['Take your time. I have all day. I am a cat.', 'Thinking very hard, are we?'],
      win: ['As I said. Calculated.', 'Do not feel bad. I am very good.'],
      lose: ['The sun was in my eyes.', 'I was going easy on you. Obviously.', 'A fluke. We both know it.'],
      draw: ['A draw. I will allow it.', 'Mercy is a sign of strength.'],
      resign: ['A wise decision. You could not win anyway.'],
    },
  },
  {
    id: 'sonny',
    name: 'Sonny',
    elo: 800,
    photo: p('sonny'),
    avatar: p('sonny'),
    tagline: 'Half asleep. Fully dangerous when you slip up.',
    bio: 'Sonny plays every game from a nap. He looks like he is not paying attention. He is not. But the moment you hang a piece, his eyes open.',
    style: { kind: 'maia', elo: 1270, temperature: 1 },
    backup: { kind: 'attention', depth: 6, notice: 0.36, noticeSalient: 0.71, temperature: 60 },
    think: [2600, 7000],
    lines: {
      intro: ['...mm? oh. chess. ok.', '*yawns* sure. one game.'],
      start: ['wake me up when it is my turn', 'zzz... ok, ready.'],
      catCapture: ['...mm. i will take that.', 'thanks.', '*eats piece* ...ok back to sleep'],
      playerCapture: ['hm. fair.', 'eh, i did not need that one'],
      catCheck: ['check. ...zzz', 'your king. it is in check. or whatever.'],
      playerCheck: ['ugh. fine. i will move.', 'do i have to?'],
      playerBlunder: ['...oh? *opens one eye*', 'oh. you hung that. i am awake now.'],
      catBlunder: ['...that was a dream move', 'oops. was napping.'],
      catWinning: ['this is nice. comfy position.', 'i could do this in my sleep. i am doing this in my sleep.'],
      catLosing: ['hm. maybe i should wake up for this', 'ok. ok. focusing. ...after this nap.'],
      idle: ['*snores*', 'you take longer than my naps'],
      win: ['gg. time for a real nap.', '...did i win? nice. zzz.'],
      lose: ['gg. you earned that. i am going back to sleep.', 'ok you win. wake me up for a rematch.'],
      draw: ['a draw. fine by me. less work.'],
      resign: ['oh, you are done? cool. nap time.'],
    },
  },
  {
    id: 'eric',
    name: 'Eric',
    elo: 1039,
    photo: p('eric'),
    avatar: p('eric'),
    tagline: 'Wide-eyed. Intense. Takes this way too seriously.',
    bio: 'Eric stares at the board without blinking. He has watched every chess video on the family laptop. Twice. He is not here to have fun.',
    style: { kind: 'maia', elo: 1595, temperature: 1 },
    backup: { kind: 'attention', depth: 6, notice: 0.68, noticeSalient: 0.93, temperature: 60 },
    think: [3000, 8000],
    lines: {
      intro: ['I have been studying.', 'I have been expecting you.'],
      start: ['I do not blink. You will blink first.', 'Prepare yourself.'],
      catCapture: ['Exactly as I studied.', 'Material is material.', 'Thank you. I will remember this.'],
      playerCapture: ['...noted.', 'You will regret that.', 'I did not see that. I see it now.'],
      catCheck: ['Check. Your king is not safe here.', 'Check. I see everything.'],
      playerCheck: ['A check is not a checkmate.', 'Do not get excited.'],
      playerBlunder: ['*stares without blinking*', 'That was a mistake. You know it was a mistake.'],
      catBlunder: ['...that was a test. You failed to notice.', 'I will not speak of this.'],
      catWinning: ['The position is mine.', 'Every move you make, I have studied.'],
      catLosing: ['Impossible.', 'I have studied for this. This should not be happening.', '*stares harder*'],
      idle: ['I can wait. I can wait forever.', '*has not blinked in 4 minutes*'],
      win: ['As studied.', 'You played well. I played better. I always will.'],
      lose: ['...I need to study more.', 'This is not over. Rematch.', 'How. HOW.'],
      draw: ['A draw is not a win. I will be back.'],
      resign: ['You know when you are beaten. Respect.'],
    },
  },
  {
    id: 'hydra',
    name: 'The Hydra',
    elo: 1320,
    photo: p('hydra'),
    avatar: p('hydra-avatar'),
    tagline: 'Three heads. One mind. It has already seen this game.',
    bio: 'Nora, Lance and Eric, joined into one ancient creature. The Hydra has watched ten thousand games from the windowsill. It has stopped being surprised.',
    style: { kind: 'maia', elo: 1830, temperature: 1 },
    backup: { kind: 'attention', depth: 7, notice: 0.77, noticeSalient: 0.96, temperature: 55 },
    think: [3500, 9000],
    lines: {
      intro: [
        { head: 'all', text: 'We have been waiting for you.' },
        { head: 'eric', text: 'Free will is an illusion you have already lost.' },
      ],
      start: [
        { head: 'lance', text: 'Every game begins the same way. Pieces in rows. Hope in your heart.' },
        { head: 'eric', text: 'We have played this game before. You were there. You do not remember.' },
        { head: 'nora', text: 'Move, little one. The board is patient. So are we.' },
      ],
      catCapture: [
        { head: 'eric', text: 'Everything you hold, you hold only for a while.' },
        { head: 'nora', text: 'The river takes the stone. The stone does not argue.' },
        { head: 'lance', text: 'We do not take. We simply collect what was always ours.' },
      ],
      playerCapture: [
        { head: 'lance', text: 'A gift freely given is not a loss.' },
        { head: 'eric', text: 'Enjoy it. Joy is brief. That is what makes it joy.' },
        { head: 'nora', text: 'Hm. The little one has teeth.' },
      ],
      catCheck: [
        { head: 'all', text: 'Your king feels it now. The cold.' },
        { head: 'eric', text: 'Check. Not a threat. A reminder.' },
      ],
      playerCheck: [
        { head: 'lance', text: 'A sting does not fell the mountain.' },
        { head: 'nora', text: 'Oh. That tickles.' },
      ],
      playerBlunder: [
        { head: 'eric', text: 'Ah. There it is. We knew it would come.' },
        { head: 'nora', text: 'The mouse always steps into the light eventually.' },
        { head: 'lance', text: 'You saw it too late. Most do.' },
      ],
      catBlunder: [
        { head: 'lance', text: 'Even the tide recedes. It always returns.' },
        { head: 'eric', text: 'Which of you moved that? ...No matter.' },
      ],
      catWinning: [
        { head: 'all', text: 'You can resign. We will still be here. We are always here.' },
        { head: 'eric', text: 'Your position is a house built on sand. We are the sea.' },
        { head: 'nora', text: 'Shh. It is almost over. Rest now.' },
      ],
      catLosing: [
        { head: 'lance', text: 'Interesting. It has been many lifetimes since we were interesting to ourselves.' },
        { head: 'eric', text: 'Nora. NORA. Stop chasing the bishop.' },
        { head: 'nora', text: 'It was a very shiny bishop.' },
      ],
      idle: [
        { head: 'eric', text: 'We have waited a thousand years. We can wait a thousand more.' },
        { head: 'nora', text: 'Silence is also a move. It is rarely the best one.' },
      ],
      win: [
        { head: 'all', text: 'It was always going to end this way. It always does.' },
        { head: 'eric', text: 'Do not be sad. You lost to something very old.' },
        { head: 'lance', text: 'Come back when you have grown another head.' },
      ],
      lose: [
        { head: 'all', text: '...Well. That has not happened in a very long time.' },
        { head: 'lance', text: 'This is Nora’s fault.' },
        { head: 'nora', text: 'It is Eric’s fault.' },
        { head: 'eric', text: 'Be quiet, both of you. ...Well played, little one. You have earned the windowsill.' },
      ],
      draw: [{ head: 'all', text: 'Balance. Even the Hydra respects balance.' }],
      resign: [{ head: 'all', text: 'To know when you are beaten is its own kind of wisdom.' }],
    },
  },
];

export const LADDER: CatId[] = ['nora', 'lance', 'sonny', 'eric', 'hydra'];

export function catById(id: CatId): Cat {
  return CATS.find((c) => c.id === id)!;
}

export const HEAD_PHOTOS: Record<HeadId, string> = { nora: p('nora'), lance: p('lance'), eric: p('eric') };

export function toLine(l: string | Line): Line {
  return typeof l === 'string' ? { text: l } : l;
}
