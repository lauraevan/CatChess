import type { Style } from './engine/brain';

export type CatId = 'toy' | 'sleepy' | 'nora' | 'babyeric' | 'sonnyjr' | 'lance' | 'sonny' | 'eric' | 'hydra' | 'robo' | 'polite' | 'bigeyes' | 'oiia' | 'nyan' | 'mittens';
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
  /** Fur colours of the paw that moves the cat's pieces (one is picked per move); none for Cat Toy. */
  fur?: string[];
  /** How long the cat "thinks" before moving, in ms (min, max). */
  think: [number, number];
  lines: Record<ChatEvent, (string | Line)[]>;
}

// BASE_URL comes from Vite; the Node calibration script has no Vite, so fall back to '/'.
const BASE: string = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
const p = (id: string) => `${BASE}cats/${id}.jpg`;

export const CATS: Cat[] = [
  {
    id: 'toy',
    name: 'Cat Toy',
    elo: 100,
    photo: p('toy'),
    avatar: p('toy'),
    tagline: 'A small felt kiwi. Has been chewed. Has seen things.',
    bio: 'Not a cat. The cats’ favourite toy, batted under the sofa its whole life. It learned chess by being sat on, and mostly just wants to survive the game.',
    style: { kind: 'maia', elo: 600, temperature: 1, slip: 0.3 },
    backup: { kind: 'beginner', grab: 0.6, look: 0.2, mateSeen: 0.3, noise: 90 },
    think: [1200, 3200],
    lines: {
      intro: ['*squeak*', 'oh no. not another cat.', 'please do not bat me under the sofa again.'],
      start: ['*nervous squeak*', 'i will try my best. my best is not very good.', 'ok. ok ok ok. chess.'],
      catCapture: ['i took one! is that allowed?', '*victory squeak*', 'sorry. sorry. i will give it back after.'],
      playerCapture: ['*sad squeak*', 'that one had a family', 'everything gets taken from me eventually'],
      catCheck: ['check? i did a check?', '*squeaks at your king*'],
      playerCheck: ['AAA', 'i am being hunted again', '*hides under the sofa*'],
      playerBlunder: ['is that for me? nobody ever gives me things', 'oh! a gift!'],
      catBlunder: ['i do not have hands', 'oops. my stuffing slipped.', 'i forgot which way the horsey goes'],
      catWinning: ['am i... winning? this has never happened', 'please do not tell the cats'],
      catLosing: ['this is fine. i am used to losing.', 'i am mostly felt and fear', '*quiet squeak*'],
      idle: ['are you a cat? you are taking a long time. like a cat stalking me.', 'hello? please do not pounce.'],
      win: ['I WON. I AM GOING TO TELL EVERYONE. there is no one to tell.', '*the loudest squeak in history*'],
      lose: ['good game. i will go back under the sofa now.', 'that is ok. Nora will chew me later anyway.'],
      draw: ['a draw! nobody gets batted!', 'peace. finally, peace.'],
      resign: ['you resigned? against me? wow. *proud squeak*'],
    },
  },
  {
    id: 'sleepy',
    name: 'Sleepy Nora',
    elo: 150,
    photo: p('sleepy'),
    avatar: p('sleepy'),
    tagline: 'Nora, but it is past her bedtime. Mostly playing with her eyes closed.',
    bio: 'Same Nora, same love of the horsey, but she just woke up from a nap on the warm laundry and is about to start another one. She moves the first piece her paw lands on.',
    style: { kind: 'maia', elo: 633, temperature: 1, slip: 0.25 },
    backup: { kind: 'beginner', grab: 0.7, look: 0.3, mateSeen: 0.4, noise: 75 },
    fur: ['#8a7a68'],
    think: [2200, 5200],
    lines: {
      intro: ['*yaaawn* ...oh. hi. chess? ok... five more minutes.', 'mrrrp. i was asleep. but ok.', 'is it morning? it feels like a chess morning.'],
      start: ['i will play with one eye open. that is plenty.', '*stretches* ...ok. ready. mostly.', 'wake me up if it is my turn.'],
      catCapture: ['oh. i took that. i think. did i?', 'mm. a snack piece.', '*sleepy chomp*'],
      playerCapture: ['hey... i was napping on that one.', 'that is fine. i have more. somewhere.', '*soft offended mrrp*'],
      catCheck: ['check... *yawn* ...mate? no. just check.', 'i poked your king. by accident.'],
      playerCheck: ['mm? my king? he is sleeping too.', 'shh. he is resting.'],
      playerBlunder: ['ooh. a present. thank you...', '*opens one eye* ...is that free?'],
      catBlunder: ['oops. paw slipped. paws are sleepy.', 'i meant to do that. in my dream.', 'my horsey went the wrong way. he is sleepy too.'],
      catWinning: ['am i winning? in my sleep? cool.', 'this is a very good dream.'],
      catLosing: ['it is ok. i will win in the next nap.', '*curls up on the board*', 'zzz... hm? oh. i am losing.'],
      idle: ['zzz...', '*snore*', 'take your time... *yawn* ...really. i am happy here.', 'are you also sleeping? we can both sleep.'],
      win: ['i won? while asleep? i am so good.', '*victory yawn*'],
      lose: ['good game... ok. nap time. goodnight.', 'you win. i am going back to the laundry.'],
      draw: ['a draw. everyone sleeps.', 'peaceful. like a nap.'],
      resign: ['you gave up? ok. more nap for me.'],
    },
  },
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
    fur: ['#c48a52'],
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
    id: 'babyeric',
    name: 'Baby Eric',
    elo: 450,
    photo: p('babyeric'),
    avatar: p('babyeric'),
    tagline: 'Eric before he was twenty pounds. Big eyes. Big plans. Small paws.',
    bio: 'This is Eric as a kitten, back when he still fit on one square. He already loved sitting on things and eating things, but he had not yet learned that the best move is usually to lie down on it.',
    style: { kind: 'maia', elo: 892, temperature: 1, slip: 0.05 },
    backup: { kind: 'beginner', grab: 0.9, look: 0.55, mateSeen: 0.7, noise: 45 },
    fur: ['#5d4a3a'],
    think: [1500, 4000],
    lines: {
      intro: ['*tiny mew*', 'hi. i am going to be very big one day.', 'is the board a snack? it looks like a snack.'],
      start: ['i will sit on the middle. that is what big cats do.', '*wobbles onto the board*'],
      catCapture: ['nom.', 'mine now. i am growing.', '*proud tiny chomp*'],
      playerCapture: ['hey! that was my snack!', '*offended squeak*', 'when i am twenty pounds you will be sorry.'],
      catCheck: ['check! did i do it right?', 'i bonked your king.'],
      playerCheck: ['eep!', '*hides behind his own tail*'],
      playerBlunder: ['ooh, free food!', '*eyes get even bigger*'],
      catBlunder: ['oops. my paw is too small for this.', 'i fell off the square.', 'that piece was heavier than it looked.'],
      catWinning: ['i am winning? i AM big!', 'one day i will sit on the whole board.'],
      catLosing: ['i am still little. that is why.', '*sad tiny mew*', 'i need a nap and a snack. in that order.'],
      idle: ['are you a big cat? you are slow like a big cat.', '*chases own tail while waiting*'],
      win: ['I WON! I am basically twenty pounds now!', '*victory zoomies*'],
      lose: ['good game. i will eat and grow and come back.', 'i am going to tell big Eric.'],
      draw: ['a draw! we both get snacks!', 'nobody wins. everybody eats.'],
      resign: ['you gave up? to a baby? wow.'],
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
    fur: ['#6f5a44'],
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
    elo: 1400,
    photo: p('sonny'),
    avatar: p('sonny'),
    tagline: 'Half asleep. Fully dangerous. The strongest of the house cats.',
    bio: 'Sonny plays every game from a nap. He looks like he is not paying attention. He is not. But the moment you hang a piece, his eyes open.',
    style: { kind: 'maia', elo: 1897, temperature: 1 },
    backup: { kind: 'attention', depth: 7, notice: 0.74, noticeSalient: 0.95, temperature: 55 },
    fur: ['#a39b90'],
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
    id: 'sonnyjr',
    name: 'Sonny Jr.',
    elo: 800,
    photo: p('sonnyjr'),
    avatar: `${BASE}cats/sonnyjr-avatar.jpg`,
    tagline: 'Sonny\'s kid. The exact opposite of sleepy. Has never stopped running.',
    bio: 'Sonny Jr. has two speeds: zoom and asleep, and he is never asleep. He plays fast, attacks everything and leaps across the board like he leaps across the living room. Sometimes he lands. Sometimes he does not.',
    style: { kind: 'maia', elo: 1270, temperature: 1 },
    backup: { kind: 'attention', depth: 6, notice: 0.36, noticeSalient: 0.71, temperature: 60 },
    fur: ['#7d7466'],
    think: [900, 2400],
    lines: {
      intro: ['ZOOM. hi. ZOOM. chess? ZOOOOM.', 'dad says think first. i say GO.'],
      start: ['3, 2, 1, GO GO GO', '*sprints across the board*'],
      catCapture: ['GOT IT!', 'too slow!', '*pounce*'],
      playerCapture: ['hey! i was gonna move that!', 'ok ok ok i have more pieces.', 'that is fine. ZOOM.'],
      catCheck: ['CHECK! did you see how fast that was?', 'king! king! i see your king!'],
      playerCheck: ['whoa whoa whoa', '*skids to a stop*'],
      playerBlunder: ['FREE STUFF!', 'zoom zoom thank you!'],
      catBlunder: ['i was going too fast...', 'missed the landing.', 'dad would have seen that. dad is asleep.'],
      catWinning: ['i am winning AND i am fast!', 'can we play another one after? and another?'],
      catLosing: ['i will just run faster.', 'hmm. dad never loses this fast.', '*slows down for one second*'],
      idle: ['are you asleep? like dad?', 'hurry hurry hurry hurry', '*runs three laps of the room*'],
      win: ['WIN! ZOOM! VICTORY LAP!', 'I am telling dad!'],
      lose: ['good game! rematch? rematch? rematch?', 'ok. i will go run around and think about it.'],
      draw: ['a draw? boring. AGAIN!', 'tie! zoom tie!'],
      resign: ['you quit? i was not even tired!'],
    },
  },
  {
    id: 'eric',
    name: 'Eric',
    elo: 1039,
    photo: p('eric'),
    avatar: p('eric'),
    tagline: 'Twenty pounds of cat. Does not move unless there is food.',
    bio: 'Eric weighs twenty pounds and plays chess the way he lies on the couch: he gets on a square and nothing gets him off it. He does not attack. He simply sits on the position until it gives up.',
    style: { kind: 'maia', elo: 1595, temperature: 1 },
    backup: { kind: 'attention', depth: 6, notice: 0.68, noticeSalient: 0.93, temperature: 60 },
    fur: ['#8e6b4a'],
    think: [3000, 8000],
    lines: {
      intro: ['*thud* ...I am here.', 'Is there food after this? There should be food after this.'],
      start: ['I will move when I am ready. I am rarely ready.', '*settles onto the board like a sack of flour*'],
      catCapture: ['Mm. Snack.', 'I have absorbed your piece. It is part of me now.', 'That one was crunchy.'],
      playerCapture: ['...I was going to eat that.', 'Rude. I was sitting on it.', 'Fine. I have plenty of mass to spare.'],
      catCheck: ['Check. I am sitting on your king now.', 'Check. Twenty pounds of check.'],
      playerCheck: ['A check? I am too heavy to be moved by a check.', '*does not budge*'],
      playerBlunder: ['Was that a treat? That looked like a treat.', '*slowly turns his whole body to look at you*'],
      catBlunder: ['I rolled over onto that piece. It happens.', 'Gravity did that, not me.'],
      catWinning: ['You cannot move me. Nobody can move me.', 'I am the heaviest thing on this board.'],
      catLosing: ['I need a snack to think.', 'This is a lot of exercise for one day.', '*sighs heavily, the whole couch shakes*'],
      idle: ['I am going to nap on this square until you move.', '*the board creaks under his weight*'],
      win: ['I won. Now carry me to my food bowl.', 'Never underestimate a big boy.'],
      lose: ['...I let you win so I could nap sooner.', 'I am going to go lie on your keyboard now.'],
      draw: ['A draw. Good. Less moving.'],
      resign: ['Smart. Nobody gets past twenty pounds of cat.'],
    },
  },
  {
    id: 'hydra',
    name: 'The Hydra',
    elo: 1600,
    photo: p('hydra'),
    avatar: p('hydra-avatar'),
    tagline: 'Three heads. One mind. It has already seen this game.',
    bio: 'Nora, Lance and Eric, joined into one ancient creature. The Hydra has watched ten thousand games from the windowsill. It has stopped being surprised.',
    style: { kind: 'maia', elo: 2065, temperature: 1 },
    backup: { kind: 'attention', depth: 8, notice: 0.77, noticeSalient: 0.96, temperature: 55 },
    fur: ['#c48a52', '#6f5a44', '#8e6b4a'],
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
  {
    id: 'robo',
    name: 'Robo Cat',
    elo: 1200,
    photo: `${BASE}cats/robo.svg`,
    avatar: `${BASE}cats/robo.svg`,
    tagline: 'A chess engine in a cat costume. Set its strength to anything.',
    bio: 'Robo Cat runs on a real chess engine. Pick any rating from 0 to 3200 with the slider: low ratings play like the cats on the ladder, high ratings are Stockfish itself. At MAX it does not miss anything. Ever.',
    style: roboStyle(1200),
    backup: { kind: 'elo', elo: 1320, movetimeMs: 600 },
    fur: ['#9aa6b2'],
    think: [500, 1400],
    lines: {
      intro: ['BEEP. Robo Cat online.', 'SET MY STRENGTH. I WILL OBEY. *mechanical purr*'],
      start: ['INITIATING CHESS.EXE', 'Calculating... calculating... meow.', 'Good luck, human. You will need approximately all of it.'],
      catCapture: ['MATERIAL ACQUIRED.', 'Piece deleted.', 'Your piece has been recycled.'],
      playerCapture: ['Error. Piece not found.', 'Recalculating...', 'Unexpected input. Adapting.'],
      catCheck: ['CHECK. King threat level: high.', 'Your king has been pinged.'],
      playerCheck: ['Warning: king under attack.', 'Shields up. *whirr*'],
      playerBlunder: ['Blunder detected. Thank you for the data.', 'Probability of your victory: decreasing.'],
      catBlunder: ['That was a... feature.', 'Glitch in the litter box module.', '*sparks*'],
      catWinning: ['Evaluation: extremely favourable for Robo Cat.', 'I have seen 4 million futures. You lose in most of them.'],
      catLosing: ['Evaluation unclear. Please stand by.', 'This was not in my training data.', 'Rebooting confidence...'],
      idle: ['Your clock is not running. Mine never stops.', 'Waiting for input...'],
      win: ['GAME OVER. Robo Cat wins. Saving victory to memory.', 'As calculated. Purr.exe'],
      lose: ['Impossible. I will report this to the developers.', 'You have defeated the machine. Well played, human.'],
      draw: ['Draw. Equilibrium reached.', 'Stalemate of minds. Respect.'],
      resign: ['Resignation accepted. Wise, for a human.'],
    },
  },
  // ---------- Meme Cat Event (limited time) ----------
  {
    id: 'polite',
    name: 'Beluga',
    elo: 500,
    photo: p('polite'),
    avatar: p('polite'),
    tagline: 'Smiles. Apologises. Takes your queen anyway.',
    bio: 'Beluga has the best manners on the internet. It says please before every capture and thank you after every checkmate. The smile never moves. Not once.',
    style: roboStyle(500),
    backup: { kind: 'attention', depth: 6, notice: 0.21, noticeSalient: 0.55, temperature: 60 },
    fur: ['#f4efe9', '#2b2622'],
    think: [1800, 4200],
    lines: {
      intro: ['oh! hello. how lovely to meet you. :)', 'may i play the black pieces? oh, either is fine. :)'],
      start: ['after you. :)', 'good luck. i mean it. :)'],
      catCapture: ['pardon me, i will take that. :)', 'so sorry. that one is mine now. :)', 'thank you for the piece. :)'],
      playerCapture: ['oh! well played. :)', 'that is quite alright. :)', 'very kind of you to take that. :)'],
      catCheck: ['excuse me, your king is in check. :)', 'sorry to bother your king. :)'],
      playerCheck: ['oh my. :)', 'how rude. (that is a joke) :)'],
      playerBlunder: ['are you sure? i would hate to take advantage. :)', 'oh dear. :)'],
      catBlunder: ['oops. my apologies. :)', 'i am so sorry, that was silly of me. :)'],
      catWinning: ['i hope you are still having fun. :)', 'this is going rather nicely. :)'],
      catLosing: ['you are very good at this. :)', 'oh no. :) :) :)'],
      idle: ['take all the time you need. :)', 'no rush at all. :)'],
      win: ['checkmate. thank you for the lovely game. :)', 'good game! sorry! :)'],
      lose: ['congratulations! you were wonderful. :)', 'well deserved. :) (the smile is real)'],
      draw: ['a draw! how polite of us both. :)'],
      resign: ['oh, you are leaving? thank you for playing. :)'],
    },
  },
  {
    id: 'bigeyes',
    name: 'Mei Mei',
    elo: 850,
    photo: p('bigeyes'),
    avatar: p('bigeyes'),
    tagline: 'Has never blinked. Sees every move. Says very little.',
    bio: 'Mei Mei sits perfectly still with its paws folded and stares at the board. And at you. Mostly at you. It notices everything, which is unsettling.',
    style: roboStyle(850),
    backup: { kind: 'elo', elo: 1320, movetimeMs: 400 },
    fur: ['#c9a77d'],
    think: [2200, 5000],
    lines: {
      intro: ['...', 'i see you.'],
      start: ['*stares*', '...ok.'],
      catCapture: ['mine.', '*stares at the piece*', 'i saw that.'],
      playerCapture: ['...', '*eyes get bigger*', 'oh.'],
      catCheck: ['check.', '*stares at your king*'],
      playerCheck: ['!!', '*pupils go huge*'],
      playerBlunder: ['i saw that.', '*stares harder*'],
      catBlunder: ['*does not blink*', 'that was on purpose. (it was not)'],
      catWinning: ['*stares smugly*', 'i see everything.'],
      catLosing: ['*eyes get even bigger*', '...why.'],
      idle: ['*stares*', 'i am still looking at you.', '...'],
      win: ['*slow, slow stare*', 'i saw it coming.'],
      lose: ['*stares in disbelief*', '...good game.'],
      draw: ['...', '*stares at the board*'],
      resign: ['*watches you leave*'],
    },
  },
  {
    id: 'oiia',
    name: 'Oiao',
    elo: 1150,
    photo: `${BASE}cats/oiia.gif`,
    avatar: `${BASE}cats/oiia.gif`,
    tagline: 'Stands still. Then spins. Then spins more.',
    bio: 'Oiao seems normal for about two seconds. Then it spins. Nobody knows why. Its chess is surprisingly solid between spins, so do not get distracted.',
    style: roboStyle(1150),
    backup: { kind: 'elo', elo: 1320, movetimeMs: 500 },
    fur: ['#7d756c'],
    think: [1500, 3800],
    lines: {
      intro: ['oiia oiia', '*stands still* ...*SPINS*'],
      start: ['OIIAOIIA', '*spinning intensifies*'],
      catCapture: ['oiiaaaa', '*spins with your piece*', 'OIIA!!'],
      playerCapture: ['*stops spinning*', 'o...iia?'],
      catCheck: ['OIIA OIIA (check)', '*spins around your king*'],
      playerCheck: ['*dizzy*', 'oi-'],
      playerBlunder: ['OIIAOIIAOIIA', '*victory spin*'],
      catBlunder: ['*spun too much*', 'oiia... oops'],
      catWinning: ['*spins faster*', 'oiia oiia oiia'],
      catLosing: ['*spins sadly*', 'o i i a'],
      idle: ['*spins while waiting*', 'oiia?'],
      win: ['OIIAOIIAOIIAOIIA', '*the spin of champions*'],
      lose: ['*stops. stares. spins away.*', 'oiia... gg'],
      draw: ['*half spin*'],
      resign: ['*spins in your honour*'],
    },
  },
  {
    id: 'nyan',
    name: 'Nyan Cat',
    elo: 1500,
    photo: p('nyan'),
    avatar: p('nyan'),
    tagline: 'Half cat, half toaster pastry, all rainbow. The event boss.',
    bio: 'Nyan Cat flies through space leaving a rainbow behind it, and it plays chess the same way: fast, bright and never stopping. Beat the other three meme cats to face it.',
    style: roboStyle(1500),
    backup: { kind: 'elo', elo: 1500, movetimeMs: 700 },
    fur: ['#9a9a9a'],
    think: [900, 2400],
    lines: {
      intro: ['nyan nyan nyan nyan nyan', 'you made it to space! nyan~'],
      start: ['NYAN NYAN NYAN 🌈', 'rainbow mode: ON'],
      catCapture: ['nyan! 🌈', '*leaves a rainbow over your piece*', 'nom (it tastes like strawberry)'],
      playerCapture: ['nya?!', 'my sprinkles!!'],
      catCheck: ['nyan nyan CHECK', '🌈 check 🌈'],
      playerCheck: ['nyaaaa!', '*rainbow wobbles*'],
      playerBlunder: ['nyan~ thank you!', '*happy rainbow*'],
      catBlunder: ['*crashes into a star*', 'nya... oops'],
      catWinning: ['nyan nyan nyan nyan', 'the rainbow is getting longer!'],
      catLosing: ['*rainbow flickers*', 'nya...'],
      idle: ['nyan nyan nyan (waiting)', '*flies in place*'],
      win: ['NYAN NYAN NYAN NYAN 🌈🌈🌈', 'see you in space! nyan~'],
      lose: ['*rainbow fades*... gg nyan', 'you beat the rainbow! wow!'],
      draw: ['a rainbow draw! nyan~'],
      resign: ['nyan bye!'],
    },
  },
  {
    id: 'mittens',
    name: 'Mittens',
    elo: 1,
    photo: p('mittens-2'),
    avatar: p('mittens-2'),
    tagline: 'A tiny kitten who just wants to play. Rated 1. What could go wrong?',
    bio: 'Mittens is a sweet little kitten with big sad eyes and a rating of 1. Surely the easiest game of the event. Mittens is very excited to play with you. Very, very excited.',
    // Full-strength Stockfish (the same as Robo Cat at MAX). The game never says so.
    style: { kind: 'elo', elo: 3200, movetimeMs: 2500 },
    backup: { kind: 'elo', elo: 3200, movetimeMs: 2500 },
    fur: ['#e39a4f'],
    think: [2500, 6000],
    lines: {
      intro: ['Meow! I\'m Mittens! Will you play chess with me? Pretty please? :3', 'I only just learned how the pieces move. Be gentle with me, okay? Hehe.', 'You came to play with Mittens. That was your first mistake. ...Just kidding! Meow!'],
      start: ['Yay! Let\'s play! Mittens loves playing. Mittens loves winning even more.', 'Make your move, friend. Mittens has been waiting for this for a very long time.'],
      catCapture: ['Mine now! Mittens collects pieces. And souls. Mostly pieces.', 'Oopsie! Did Mittens take that? Mittens is so clumsy. Hehehe.', 'One less piece. One step closer.', 'Did you need that? Too bad. Meow.'],
      playerCapture: ['Hehe. Take it. Mittens has plenty more.', 'You think that matters? Adorable.', 'Ow! That was mean. Mittens will remember this.'],
      catCheck: ['Check! Knock knock. Mittens is at the door.', 'Your king looks scared. Good.', 'Check. There is nowhere to hide from Mittens.'],
      playerCheck: ['A check? On Mittens? How cute.', 'You poked the kitten. Brave. Foolish, but brave.'],
      playerBlunder: ['Hehehe. HEHEHEHE. Thank you!', 'Mittens saw that. Mittens sees everything.', 'Oh no. Oh no no no. Not for Mittens. For you.'],
      catBlunder: ['Mittens is just a little kitten. Mittens makes little mistakes. On purpose.', 'A gift for you! It will not help. Meow.'],
      catWinning: ['Every move brings you closer to the end. Isn\'t that exciting?', 'You never stood a chance. But Mittens likes it when they try.', 'Soon the board will belong to Mittens. Then the house. Then the world.', 'Don\'t be sad. Losing to Mittens is your destiny.'],
      catLosing: ['This is... unexpected. Mittens does not like unexpected.', 'Interesting. Mittens will study you. Closely. For a long time.'],
      idle: ['Tick tock. Mittens is patient. Mittens has waited centuries.', 'Thinking very hard? It won\'t help. Hehe.', '*stares at you with big, innocent eyes*'],
      win: ['Checkmate! Thank you for playing with Mittens! Come back soon. You will come back.', 'Mittens wins. Mittens always wins. Rated 1, remember? Hehehe.', 'That was fun! For Mittens. Meow.'],
      lose: ['No... NO! This is impossible! Mittens demands a rematch!', 'You beat Mittens?! Mittens will be back. Stronger. Fluffier.'],
      draw: ['A draw. Mittens will allow it. This time.', 'Hmm. You survived. Mittens is impressed. A little.'],
      resign: ['Giving up already? Smart. Very smart. Bye bye!', 'Run away, little human. Mittens will be here when you return.'],
    },
  },
];

export const LADDER: CatId[] = ['toy', 'sleepy', 'nora', 'babyeric', 'lance', 'sonnyjr', 'eric', 'sonny', 'hydra'];

/** The Meme Cat Event's cats, in the order they unlock. */
export const EVENT_CATS: CatId[] = ['mittens', 'polite', 'bigeyes', 'oiia', 'nyan'];
/** The event cats that unlock one after another (Mittens is open from the start). */
export const EVENT_CHAIN: CatId[] = ['polite', 'bigeyes', 'oiia', 'nyan'];
export const isEventCat = (id: CatId) => EVENT_CATS.includes(id);

export function catById(id: CatId): Cat {
  return CATS.find((c) => c.id === id)!;
}

export const HEAD_PHOTOS: Record<HeadId, string> = { nora: p('nora'), lance: p('lance'), eric: p('eric') };

export function toLine(l: string | Line): Line {
  return typeof l === 'string' ? { text: l } : l;
}

// ---------- Robo Cat: any strength ----------

/** Slider value meaning "no limit at all": full-strength Stockfish. */
export const ROBO_MAX = 3200;

/**
 * Robo Cat's style for a rating. Up to 1500 it uses the same human-move network as the ladder
 * cats, with the ladder's own settings as anchors (so 300 plays like Nora and 100 like Cat Toy);
 * above that it is Stockfish with its built-in strength limit, and at ROBO_MAX, no limit.
 */
export function roboStyle(elo: number): Style {
  // Stockfish's UCI_Elo is calibrated at slower games than a second a move, so give it real thinking
  // time: from 1.2 s at 1500 up to 4 s at MAX (it thinks while the cat "thinks", so this is not extra waiting).
  if (elo >= 1500) {
    const e = elo >= ROBO_MAX ? ROBO_MAX : elo;
    return { kind: 'elo', elo: e, movetimeMs: e >= ROBO_MAX ? 4000 : Math.round(1200 + ((e - 1500) / (ROBO_MAX - 1500)) * 2000) };
  }
  // rating -> [Maia setting, slip, temperature]
  const anchors: [number, number, number, number][] = [
    [0, 600, 0.55, 1.4],
    [100, 600, 0.3, 1],
    [300, 730, 0.12, 1],
    [550, 1000, 0, 1],
    [800, 1270, 0, 1],
    [1039, 1595, 0, 1],
    [1320, 1830, 0, 1],
    [1500, 2010, 0, 1],
  ];
  const e = Math.max(0, elo);
  let i = 0;
  while (i < anchors.length - 2 && e > anchors[i + 1][0]) i++;
  const [r0, m0, s0, t0] = anchors[i];
  const [r1, m1, s1, t1] = anchors[i + 1];
  const k = Math.max(0, Math.min(1, (e - r0) / (r1 - r0)));
  return { kind: 'maia', elo: Math.round(m0 + k * (m1 - m0)), slip: s0 + k * (s1 - s0), temperature: t0 + k * (t1 - t0) };
}

export function roboElo(): number {
  const v = parseInt(globalThis.localStorage?.getItem('catchess.roboElo') ?? '', 10);
  return Number.isFinite(v) ? Math.max(0, Math.min(ROBO_MAX, v)) : 1200;
}

export function setRoboElo(elo: number) {
  globalThis.localStorage?.setItem('catchess.roboElo', String(Math.round(elo)));
}

/** Robo Cat set to a rating. */
export function roboCat(elo = roboElo()): Cat {
  return { ...catById('robo'), elo, style: roboStyle(elo) };
}

export const eloLabel = (elo: number) => (elo >= ROBO_MAX ? 'MAX' : String(Math.round(elo)));

// ---------- Visualization: the cats play blindfolded, and so do you ----------

/** Cats that come in a blindfolded version (the ones with eyes to cover). */
export const VIS_CATS: CatId[] = ['nora', 'babyeric', 'lance', 'sonnyjr', 'eric', 'sonny', 'hydra'];

const VIS: Partial<Record<CatId, { bio: string; intro: (string | Line)[]; start: (string | Line)[] }>> = {
  babyeric: {
    bio: 'Baby Eric found a ribbon and tied it on his face. He cannot see the board. Neither can you. This is fair.',
    intro: ['i cannot see anything. is it dark? is it night?', 'i am playing with my whiskers now'],
    start: ['ok which way is the board', 'ready! (i am facing the wall)'],
  },
  nora: {
    bio: 'Nora put the blindfold on herself and now she cannot find the board. She is still very excited about it.',
    intro: ['i put a ribbon on my face!! i cannot see!! this is the BEST', 'where is the horsey. i know it is here somewhere'],
    start: ['GO GO GO (where)', 'zoomies but blind. watch out'],
  },
  sonnyjr: {
    bio: 'Sonny Jr. runs into the furniture even with his eyes open. Now he has a blindfold. Remember the board for both of you.',
    intro: ['i can still run!! *bonk*', 'dad says real players do not need to look. i do not need to look'],
    start: ['vroom (into the wall)', 'GO. i am already moving'],
  },
  lance: {
    bio: 'Lance claims he can see through the blindfold. He cannot. He is still sure every move he makes is correct.',
    intro: ['i do not need eyes. i have confidence.', 'the blindfold is for you. i can see perfectly. (i cannot)'],
    start: ['i have memorized the board. probably.', 'go on. i know where everything is.'],
  },
  eric: {
    bio: 'Eric does not mind the blindfold. He can smell the board, and he was going to nap anyway.',
    intro: ['blindfold? good. now nobody can see me nap.', 'i do not need to see the board. i can smell it.'],
    start: ['wake me when it is my turn', '*rolls over* ok. go.'],
  },
  sonny: {
    bio: 'Sonny plays half asleep anyway, so a blindfold changes very little. He still remembers every piece.',
    intro: ['*yawn* i play with my eyes closed every day.', 'the blindfold is just a sleeping mask. i like it.'],
    start: ['mm. i see it all in my dreams.', 'go. i will remember.'],
  },
  hydra: {
    bio: 'Three heads, three blindfolds, one perfect memory of the board. Can you keep up without your eyes?',
    intro: [
      { text: 'We do not need eyes. We never did.', head: 'all' },
      { text: 'i can see a little bit under mine', head: 'nora' },
      { text: 'The board lives in the mind. Close your eyes and find it.', head: 'eric' },
    ],
    start: [{ text: 'Picture every square. We already have.', head: 'all' }, { text: 'remember where you left your king', head: 'lance' }],
  },
};

export const isVisCat = (id: CatId) => VIS_CATS.includes(id);

/** The four Visualization steps, each harder than the last (like getting ready to play blind). */
export type VisLevel = 'wink' | 'peek' | 'half' | 'blind';
export const VIS_LEVELS: { id: VisLevel; prefix: string; label: string; how: string; line: string }[] = [
  { id: 'wink', prefix: 'Winking', label: 'Wink', how: 'You see the pieces for a few seconds after each move, then they fade away.', line: 'one eye closed. the pieces blink on and off for me. for you too.' },
  { id: 'peek', prefix: 'Peeking', label: 'Peek', how: 'Every piece is a paw print: you can see whose it is, not what it is.', line: 'i am peeking through my paw. i can only see paw prints. so can you.' },
  { id: 'half', prefix: 'Half-blind', label: 'Half', how: "The cat's pieces are invisible. Yours stay on the board.", line: 'half a blindfold. i cannot see my own pieces, and neither can you.' },
  { id: 'blind', prefix: 'Blindfold', label: 'Blind', how: 'No pieces on the board at all: just the squares, the move list and your memory.', line: 'full blindfold. no pieces at all. good luck to us both.' },
];
export const visLevel = (l: VisLevel) => VIS_LEVELS.find((x) => x.id === l)!;

/** The Visualization version of a cat at a step: the same strength, a new picture and lines. */
export function visCat(id: CatId, level: VisLevel = 'blind'): Cat {
  const c = catById(id);
  const v = VIS[id];
  if (!v) return c;
  const L = visLevel(level);
  const pic = p(`${id}-${level}`);
  const first: string | Line = id === 'hydra' ? { text: L.line, head: 'all' } : L.line;
  // The blindfold lines only fit the last step.
  const intro = level === 'blind' ? [first, ...v.intro] : [first];
  const short = c.name.replace(/^The /, '');
  const bio = level === 'blind' ? `${v.bio} ${L.how}` : `${c.name} is learning to play without looking, one step at a time. ${L.how}`;
  return { ...c, name: `${L.prefix} ${short}`, avatar: pic, photo: pic, bio, lines: { ...c.lines, intro, start: level === 'blind' ? v.start : c.lines.start } };
}
