// Teaching sessions: a course the coach takes you through, one short session at a time.
// Each session mixes explanations on a board, quick questions, puzzles you solve by moving
// the pieces, and practice positions you play out against the engine.
// Every position and line here is checked with Stockfish by scripts/school-check.ts.

export type Step =
  /** The coach explains something, optionally on a board with arrows and marked squares. */
  | { t: 'talk'; say: string; fen?: string; arrows?: [string, string][]; marks?: string[] }
  /** A multiple-choice question. */
  | { t: 'quiz'; q: string; options: string[]; answer: number; why: string; fen?: string }
  /**
   * Find the move(s). `line` alternates your moves and the replies (UCI). Any checkmate is
   * accepted. With `ok`, moves the engine rates within `ok` centipawns of the best are accepted
   * too (and a mate as fast); after such a move the engine picks the replies. Without `ok`,
   * only the moves in `line` count.
   */
  | { t: 'puzzle'; fen: string; say: string; line: string[]; hint: string; done: string; ok?: number }
  /** Play the position out against the engine until the goal is reached. */
  | { t: 'play'; fen: string; say: string; goal: 'mate' | 'queen'; moves: number; done: string; hint: string };

export interface Session {
  id: string;
  title: string;
  /** One line under the title. */
  blurb: string;
  icon: string;
  steps: Step[];
}

export interface Unit {
  id: string;
  title: string;
  level: string;
  /** The rating range this unit is aimed at. */
  range: string;
  sessions: Session[];
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const UNITS: Unit[] = [
  {
    id: 'basics',
    title: 'First steps',
    level: 'Beginner',
    range: '0 to 500',
    sessions: [
      {
        id: 'values',
        title: 'What the pieces are worth',
        blurb: 'Count material like a pro and stop making bad trades.',
        icon: '⚖️',
        steps: [
          {
            t: 'talk',
            fen: START,
            say: 'Every piece has a value, counted in pawns: <b>pawn 1, knight 3, bishop 3, rook 5, queen 9</b>. The king has no number: lose it and the game is over. Strong players add these numbers up before every trade.',
          },
          {
            t: 'talk',
            fen: '4k3/8/8/8/8/2N2B2/8/R2QK3 w - - 0 1',
            marks: ['c3', 'f3', 'a1', 'd1'],
            say: 'Knights and bishops are the <b>minor pieces</b> (3 each). Rooks and queens are the <b>major pieces</b>. A rook for a knight or bishop is called <b>the exchange</b>: winning it means you are 2 points up.',
          },
          {
            t: 'quiz',
            q: 'You can take a rook with your knight, but then your knight gets taken. Is that a good deal?',
            options: ['Yes: I get 5 and give 3', 'No: it is an even trade', 'No: I lose material'],
            answer: 0,
            why: 'You give 3 and get 5, so you come out 2 points ahead. That is winning the exchange.',
          },
          {
            t: 'quiz',
            q: 'Which of these trades is the worst for you?',
            options: ['My bishop for their knight', 'My queen for their rook', 'My rook for their rook'],
            answer: 1,
            why: 'A queen (9) for a rook (5) loses 4 points. Bishop for knight and rook for rook are even.',
          },
          {
            t: 'puzzle',
            fen: 'k7/8/7b/5N2/3r4/8/PPP5/6K1 w - - 0 1',
            say: 'Your knight can take two loose pieces. Take the one that is worth more.',
            line: ['f5d4'],
            hint: 'A rook is worth 5, a bishop 3.',
            done: 'Nxd4 grabs the rook. Always take the biggest free piece.',
          },
        ],
      },
      {
        id: 'safety',
        title: 'Is it safe? Stop hanging pieces',
        blurb: 'The one habit that wins the most games under 1000.',
        icon: '🛡️',
        steps: [
          {
            t: 'talk',
            say: 'Most games under 1000 are not lost to clever tricks. They are lost because a piece was left where it could be taken for free. That is called <b>hanging</b> a piece.',
          },
          {
            t: 'talk',
            fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
            arrows: [['f3', 'e5'], ['c6', 'e5']],
            say: 'Before every move, ask two questions. <b>1. After my move, can my piece be taken?</b> <b>2. Did my move leave something else unprotected?</b> Here Nxe5 looks free, but the knight on c6 guards e5: Nxe5 Nxe5 gives a knight for a pawn.',
          },
          {
            t: 'quiz',
            fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
            q: 'Count the attackers and defenders of e5. White has one attacker (Nf3). How many defenders does Black have?',
            options: ['None, it is free', 'One: the knight on c6', 'Two'],
            answer: 1,
            why: 'Only Nc6 guards e5. One attacker against one defender means the pawn is not free: you would trade a knight for a pawn.',
          },
          {
            t: 'puzzle',
            fen: 'r1bqkbnr/pppp1ppp/2n5/8/3QP3/8/PPP2PPP/RNB1KBNR w KQkq - 1 4',
            say: 'Your queen on d4 is attacked by the knight on c6. Move it to a square where nothing can take it.',
            line: ['d4e3'],
            ok: 70,
            hint: 'Check every square: can a pawn, knight or bishop reach it next move?',
            done: 'Safe. The queen is out of danger and still in the game.',
          },
          {
            t: 'puzzle',
            fen: 'r1b1kb1r/pppp1ppp/2n2n2/4p1q1/4P3/3P4/PPP2PPP/RNBQKBNR w KQkq - 1 4',
            say: 'Now the other side. Black just left something hanging. Find it and take it.',
            line: ['c1g5'],
            hint: 'Look at the queen on g5. What can reach it?',
            done: 'Bxg5 wins the queen. Always check what your opponent\'s last move left loose.',
          },
        ],
      },
      {
        id: 'opening',
        title: 'Three rules for the opening',
        blurb: 'Centre, develop, castle. And don\'t fall for the 4-move mate.',
        icon: '🚀',
        steps: [
          {
            t: 'talk',
            fen: START,
            marks: ['d4', 'e4', 'd5', 'e5'],
            say: 'In the first ten moves, follow three rules. <b>1. Take the centre</b> with a pawn (e4 or d4). <b>2. Develop</b>: bring knights and bishops out toward the middle. <b>3. Castle</b> to put your king somewhere safe.',
          },
          {
            t: 'puzzle',
            fen: START,
            say: 'Make a good first move.',
            line: ['e2e4'],
            ok: 25,
            hint: 'A centre pawn, or a knight toward the centre.',
            done: 'Good. That move fights for the centre and opens lines for your pieces.',
          },
          {
            t: 'puzzle',
            fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
            say: 'Bring another piece into the game.',
            line: ['f1c4'],
            ok: 45,
            hint: 'Your bishop on f1 has not moved yet.',
            done: 'Developed. One more piece out, and now you can castle.',
          },
          {
            t: 'talk',
            fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2',
            arrows: [['h5', 'f7'], ['h5', 'e5']],
            say: 'Some players rush the queen out to attack f7, the weakest square in Black\'s camp (only the king guards it). It is called the <b>Scholar\'s mate</b> idea. You need to know how to stop it.',
          },
          {
            t: 'puzzle',
            fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2',
            say: 'The queen attacks your e5 pawn. Defend it and develop at the same time.',
            line: ['b8c6'],
            ok: 60,
            hint: 'A knight move can guard e5.',
            done: 'Nc6 guards e5 and develops a piece. Next, watch f7.',
          },
          {
            t: 'puzzle',
            fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
            say: 'Now the bishop and queen both aim at f7: Qxf7 would be checkmate. Stop it.',
            line: ['g7g6'],
            ok: 60,
            hint: 'Block the queen, or guard f7 one more time.',
            done: 'Stopped! And if the queen stays on h5, you can chase it with ...Nf6 and gain time.',
          },
          {
            t: 'quiz',
            q: 'Why castle early?',
            options: ['It looks cool', 'Your king gets safe behind pawns and a rook comes into the game', 'It wins a pawn'],
            answer: 1,
            why: 'One move does two jobs: the king hides, and the rook joins the fight.',
          },
        ],
      },
      {
        id: 'queenmate',
        title: 'Checkmate with a queen',
        blurb: 'The first checkmate every player must know. Avoid stalemate!',
        icon: '👑',
        steps: [
          {
            t: 'talk',
            fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
            say: 'King and queen against a lone king always wins, if you know how. Use the queen as a <b>fence</b>: keep it a knight\'s jump away from the enemy king, so its box gets smaller every move.',
          },
          {
            t: 'talk',
            fen: '1k6/8/2Q5/8/8/8/8/4K3 w - - 0 1',
            say: 'Once the king is trapped on the edge, <b>stop squeezing</b> and walk your own king up. The queen cannot mate alone: it needs the king\'s help.',
            arrows: [['e1', 'd2'], ['d2', 'c3'], ['c3', 'b6']],
          },
          {
            t: 'quiz',
            fen: 'k7/8/1Q6/8/8/8/8/4K3 b - - 0 1',
            q: 'Black to move. What is this?',
            options: ['Checkmate', 'Stalemate: a draw!', 'Check'],
            answer: 1,
            why: 'Black is not in check but has no legal move. That is stalemate, and the game is a draw. Always leave the king a square until you give the final check.',
          },
          {
            t: 'puzzle',
            fen: 'k7/8/1K6/8/8/8/8/6Q1 w - - 0 1',
            say: 'Deliver checkmate in one move.',
            line: ['g1g8'],
            hint: 'Check along the back rank. Your king covers a7 and b7.',
            done: 'Checkmate! The queen checks, and your king takes away the escape squares.',
          },
          {
            t: 'play',
            fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
            say: 'Now do it for real against the engine. Mate within 20 moves. Fence the king in with the queen, then bring your king. Watch out for stalemate!',
            goal: 'mate',
            moves: 20,
            hint: 'Put the queen a knight\'s jump away from the king, then walk your king toward it.',
            done: 'You mated with king and queen. You will never draw this again.',
          },
        ],
      },
    ],
  },
  {
    id: 'tactics',
    title: 'Tactics',
    level: 'Improver',
    range: '500 to 1000',
    sessions: [
      {
        id: 'forks',
        title: 'Forks',
        blurb: 'Attack two things at once. Knights love this.',
        icon: '🍴',
        steps: [
          {
            t: 'talk',
            fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
            arrows: [['c7', 'e8'], ['c7', 'a8']],
            marks: ['c7'],
            say: 'A <b>fork</b> is one piece attacking two things at once. The opponent can only save one. Knights are the best forkers because they jump and their attacks are hard to see.',
          },
          {
            t: 'puzzle',
            fen: 'r3k3/7p/8/3N4/8/8/PP6/4K3 w - - 0 1',
            say: 'Win the rook with a fork.',
            line: ['d5c7', 'e8d7', 'c7a8'],
            hint: 'Find a knight square that checks the king and hits a8.',
            done: 'Check and attack: the king had to move, and the rook fell.',
          },
          {
            t: 'puzzle',
            fen: '2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1',
            say: 'Win the queen.',
            line: ['d5e7', 'g8f8', 'e7c8'],
            hint: 'A knight check on e7 sees c8 too.',
            done: 'The royal fork: king and queen at the same time.',
          },
          {
            t: 'puzzle',
            fen: '4k3/7p/8/8/7b/8/PP6/3Q2K1 w - - 0 1',
            say: 'Queens can fork too. Win the bishop.',
            line: ['d1a4', 'e8f7', 'a4h4'],
            ok: 60,
            hint: 'Find a check that also lines up with h4.',
            done: 'Check plus attack. Queens fork along lines in eight directions.',
          },
          {
            t: 'puzzle',
            fen: 'r1bqkb1r/pppp1ppp/2n5/4p3/2B1N3/5N2/PPPP1PPP/R1BQK2R b KQkq - 0 5',
            say: 'A real opening trick. You are Black: you just gave up a knight on e4 and White took it. Win the piece back with a pawn fork.',
            line: ['d7d5'],
            ok: 60,
            hint: 'One pawn move attacks both the bishop on c4 and the knight on e4.',
            done: 'The fork trick! One of the two white pieces falls, and you get a big centre for free.',
          },
        ],
      },
      {
        id: 'pins',
        title: 'Pins and skewers',
        blurb: 'Pieces that cannot move, and pieces that must.',
        icon: '📌',
        steps: [
          {
            t: 'talk',
            fen: 'r3k3/1p6/2n5/1B6/3P4/8/8/4K3 w - - 0 1',
            arrows: [['b5', 'e8']],
            marks: ['c6'],
            say: 'A <b>pin</b>: the knight on c6 cannot move, because the king behind it would be in check. A pinned piece is a sitting duck: attack it again!',
          },
          {
            t: 'puzzle',
            fen: 'r3k3/1p6/2n5/1B6/3P4/8/8/4K3 w - - 0 1',
            say: 'Win the pinned knight.',
            line: ['d4d5'],
            hint: 'Attack the knight with something cheap.',
            done: 'The pawn attacks the knight and it cannot run. Pile up on pinned pieces.',
          },
          {
            t: 'talk',
            fen: 'q7/7B/2k5/8/8/8/8/6K1 w - - 0 1',
            arrows: [['e4', 'c6'], ['c6', 'a8']],
            say: 'A <b>skewer</b> is a pin backwards: attack the big piece first. When it moves out of the way, take what was behind it.',
          },
          {
            t: 'puzzle',
            fen: 'q7/7B/2k5/8/8/8/8/6K1 w - - 0 1',
            say: 'Skewer the king and win the queen.',
            line: ['h7e4', 'c6b5', 'e4a8'],
            hint: 'Check the king on the long diagonal.',
            done: 'The king had to step aside, and the queen behind it was lost.',
          },
          {
            t: 'puzzle',
            fen: '8/8/8/3k3q/8/8/1K6/R7 w - - 0 1',
            say: 'The king and queen stand on the same rank. Skewer them.',
            line: ['a1a5', 'd5d4', 'a5h5'],
            hint: 'Check the king along the 5th rank.',
            done: 'Skewered along the line. Rooks and queens skewer on files and ranks.',
          },
        ],
      },
      {
        id: 'discovered',
        title: 'Discovered attacks',
        blurb: 'Move one piece, attack with two.',
        icon: '🔦',
        steps: [
          {
            t: 'talk',
            fen: '4k3/8/8/8/q3N3/8/8/4R1K1 w - - 0 1',
            arrows: [['e1', 'e8']],
            marks: ['e4'],
            say: 'The rook on e1 looks at the king, but your own knight is in the way. When the knight jumps, the rook gives check: a <b>discovered check</b>. The knight can go anywhere, even attack the queen.',
          },
          {
            t: 'puzzle',
            fen: '4k3/8/8/8/q3N3/8/8/4R1K1 w - - 0 1',
            say: 'Win the queen with a discovered check.',
            line: ['e4c3', 'a4e4', 'e1e4'],
            ok: 80,
            hint: 'Move the knight with check, to a square that attacks a4.',
            done: 'Two attacks in one move. Black had to answer the check, and the queen was lost.',
          },
          {
            t: 'talk',
            say: '<b>Removing the defender</b> is another trick with two steps: if one piece guards something important, take or chase that piece away, then grab what it was guarding.',
          },
          {
            t: 'puzzle',
            fen: 'r4rk1/ppp2ppp/5n2/6B1/8/3Q4/PPP2PPP/1B4K1 w - - 0 1',
            say: 'Your queen and bishop aim at h7, but the knight on f6 guards it. Remove the defender.',
            line: ['g5f6'],
            ok: 80,
            hint: 'Take the piece that guards h7.',
            done: 'The defender is gone. Now Qxh7 is checkmate if Black is not careful.',
          },
        ],
      },
      {
        id: 'cct',
        title: 'Checks, captures, threats',
        blurb: 'The thinking routine strong players use every move.',
        icon: '🧠',
        steps: [
          {
            t: 'talk',
            say: 'Strong players use a routine before every move. Look at <b>all checks, all captures and all threats</b>, for you <b>and</b> for your opponent. Forcing moves first: they leave the opponent the fewest answers.',
          },
          {
            t: 'puzzle',
            fen: '4r1k1/5ppp/8/8/8/8/2R2PPP/6K1 w - - 0 1',
            say: 'Before you attack, check your opponent\'s threats. What is Black threatening? Stop it.',
            line: ['h2h3'],
            ok: 60,
            hint: 'Re1 would be checkmate. Give your king an escape square, or guard e1.',
            done: 'Good defence. Checking the opponent\'s threats first saves more games than any trick.',
          },
          {
            t: 'puzzle',
            fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5',
            say: 'A quiet opening. Look for checks, captures and threats. Nothing works yet, so improve your position safely.',
            line: ['e1g1'],
            ok: 50,
            hint: 'No tactics here. Finish your development: is your king safe yet?',
            done: 'When nothing is forcing, improve your worst piece or get your king safe.',
          },
          {
            t: 'puzzle',
            fen: 'r1b1k2r/ppppqppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 b kq - 4 6',
            say: 'Your turn as Black. Checks, captures, threats... is there anything forcing? If not, play a solid move.',
            line: ['d7d6'],
            ok: 60,
            hint: 'No tactics. Open the bishop on c8 or castle.',
            done: 'Solid. Not every move needs to be a fireworks show.',
          },
        ],
      },
    ],
  },
  {
    id: 'mates',
    title: 'Checkmate patterns',
    level: 'Improver',
    range: '600 to 1200',
    sessions: [
      {
        id: 'backrank',
        title: 'Back-rank mate',
        blurb: 'The most common checkmate in real games.',
        icon: '🚪',
        steps: [
          {
            t: 'talk',
            fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
            arrows: [['d1', 'd8']],
            marks: ['f7', 'g7', 'h7'],
            say: 'After castling, the king hides behind three pawns. But if those pawns never move, the king has no way out: a rook or queen on the back rank is <b>checkmate</b>.',
          },
          {
            t: 'puzzle',
            fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
            say: 'Checkmate in one.',
            line: ['d1d8'],
            hint: 'The king is trapped behind its own pawns.',
            done: 'Back-rank mate. The pawns built the king\'s prison.',
          },
          {
            t: 'puzzle',
            fen: '2r3k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
            say: 'The rook on c8 guards the back rank. Get rid of it with a sacrifice, then mate.',
            line: ['e2e8', 'c8e8', 'e1e8'],
            hint: 'Sacrifice the queen on e8. If the rook takes, your rook takes back with mate.',
            done: 'Mate in two! Queen sacrifices that end in mate are not losing a queen, they are winning the game.',
          },
          {
            t: 'quiz',
            q: 'How do you protect your own king from back-rank mates?',
            options: ['Make a hole for it: push h3 or g3 when you have time', 'Keep the queen on a1', 'Never castle'],
            answer: 0,
            why: 'A free square (called luft) lets the king step out. Many club games are lost because nobody played h3.',
          },
        ],
      },
      {
        id: 'smothered',
        title: 'Smothered mate',
        blurb: 'A lone knight mates a king boxed in by its own pieces.',
        icon: '🐴',
        steps: [
          {
            t: 'talk',
            fen: 'r5rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
            arrows: [['g5', 'f7']],
            say: 'When a king is surrounded by its own pieces, it cannot run from a knight check. That is a <b>smothered mate</b>.',
          },
          {
            t: 'puzzle',
            fen: 'r5rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
            say: 'Checkmate in one.',
            line: ['g5f7'],
            hint: 'Which knight check can the king not escape?',
            done: 'Smothered! Its own rook and pawns trap the king.',
          },
          {
            t: 'puzzle',
            fen: 'r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1',
            say: 'The famous one: mate in two. Hint: the queen is the bait.',
            line: ['b3g8', 'a8g8', 'h6f7'],
            hint: 'Check on g8. The king cannot take (the knight guards it), so the rook must, and then...',
            done: 'Philidor\'s legacy: the rook blocks its own king, and the knight finishes it.',
          },
        ],
      },
      {
        id: 'ladder',
        title: 'The ladder mate',
        blurb: 'Two rooks walk the king to the edge.',
        icon: '🪜',
        steps: [
          {
            t: 'talk',
            fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1',
            arrows: [['a1', 'a5'], ['h1', 'h6']],
            say: 'Two rooks mate without any help from the king. One rook cuts the king off along a rank, the other gives check on the next one. Then they swap. Like climbing a <b>ladder</b>.',
          },
          {
            t: 'talk',
            fen: '8/8/3k4/R7/8/8/8/4K2R w - - 0 1',
            arrows: [['h1', 'h6']],
            say: 'The rook on a5 guards the 5th rank, so the king cannot come down. Now Rh6+ pushes it up one more rank. If the king walks toward a rook, move that rook far away on the same rank.',
          },
          {
            t: 'play',
            fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1',
            say: 'Mate the king with two rooks within 15 moves.',
            goal: 'mate',
            moves: 15,
            hint: 'One rook holds a rank, the other checks on the next rank up. Keep the rooks far from the king.',
            done: 'Up the ladder and checkmate. Same idea works with rook and queen.',
          },
        ],
      },
    ],
  },
  {
    id: 'endgames',
    title: 'Endgames',
    level: 'Club player',
    range: '800 to 1400',
    sessions: [
      {
        id: 'rookmate',
        title: 'Checkmate with a rook',
        blurb: 'King and rook against king: the box method.',
        icon: '♜',
        steps: [
          {
            t: 'talk',
            fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
            say: 'With a rook it is harder: the rook makes a <b>box</b> around the enemy king, and your king has to help every step. Shrink the box when you can, and keep your rook guarded or far away.',
          },
          {
            t: 'talk',
            fen: '3k4/8/3K4/8/8/8/8/7R w - - 0 1',
            arrows: [['h1', 'h8']],
            say: 'The final picture: the kings face each other with one square between (that is <b>opposition</b>). Now a rook check on the edge is mate.',
          },
          {
            t: 'puzzle',
            fen: '3k4/8/3K4/8/8/8/8/7R w - - 0 1',
            say: 'Mate in one.',
            line: ['h1h8'],
            hint: 'Your king covers c7, d7 and e7.',
            done: 'Mate. Rook on the edge, kings in opposition.',
          },
          {
            t: 'play',
            fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
            say: 'Mate with king and rook within 30 moves. Box the king in and bring your king close.',
            goal: 'mate',
            moves: 30,
            hint: 'Cut the king off with the rook, walk your king toward it, and check when the kings face each other.',
            done: 'King and rook mate: done. That one wins real games.',
          },
        ],
      },
      {
        id: 'pawns',
        title: 'Kings and pawns',
        blurb: 'Opposition, the square rule, and making a queen.',
        icon: '♙',
        steps: [
          {
            t: 'talk',
            fen: '8/8/8/6k1/P7/8/8/7K b - - 0 1',
            arrows: [['a4', 'a8']],
            marks: ['a4', 'e4', 'e8', 'a8', 'b8', 'c8', 'd8', 'b4', 'c4', 'd4', 'a5', 'a6', 'a7', 'e5', 'e6', 'e7'],
            say: 'The <b>rule of the square</b>: draw a square from the pawn to its queening square. If the defending king can step inside it, it catches the pawn. If not, the pawn queens.',
          },
          {
            t: 'quiz',
            fen: '8/8/8/6k1/P7/8/8/7K b - - 0 1',
            q: 'Black to move. Can the king catch the a-pawn?',
            options: ['Yes', 'No, it is outside the square'],
            answer: 1,
            why: 'Even with the first move, the king only reaches the f-file. The square ends at the e-file, so the pawn queens.',
          },
          {
            t: 'talk',
            fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1',
            say: 'With your king <b>in front of</b> your pawn, you can push the enemy king aside. Kings facing each other with one square between are in <b>opposition</b>: whoever has to move gives way.',
          },
          {
            t: 'play',
            fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1',
            say: 'Make a new queen. You have 12 moves. Lead with the king, not the pawn!',
            goal: 'queen',
            moves: 12,
            hint: 'Step your king to the side (e6 or c6), then push the pawn when the queening square is safe.',
            done: 'A new queen! King in front, opposition, then push.',
          },
        ],
      },
    ],
  },
  {
    id: 'attack',
    title: 'Attack like a strong player',
    level: 'Advanced',
    range: '1200 and up',
    sessions: [
      {
        id: 'greek',
        title: 'The Greek gift',
        blurb: 'Bishop takes h7: the classic attacking sacrifice.',
        icon: '🎁',
        steps: [
          {
            t: 'talk',
            fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 1 8',
            arrows: [['d3', 'h7'], ['f3', 'g5'], ['d1', 'h5']],
            say: 'Bishop on d3, knight on f3, queen ready for h5, and a pawn on e5 that kept the black knight off f6. When nobody can guard g5 or h5, <b>Bxh7+</b> often wins on the spot.',
          },
          {
            t: 'puzzle',
            fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 1 8',
            say: 'Make the sacrifice and follow it up.',
            line: ['d3h7', 'g8h7', 'f3g5'],
            ok: 30,
            hint: 'Take on h7 with check, then jump in with the knight with check.',
            done: 'The knight and queen join in. The king is out in the open and the attack crashes through.',
          },
          {
            t: 'quiz',
            q: 'What makes the Greek gift work?',
            options: ['Black cannot guard g5 or h5, and the f6 knight has been chased away', 'You always win when you sacrifice', 'Black has castled queenside'],
            answer: 0,
            why: 'Check the follow-up first: can a black piece take on g5, or cover h5? If not, the sacrifice is usually winning.',
          },
        ],
      },
      {
        id: 'mygames',
        title: 'Learn from your games',
        blurb: 'Your coach finds your real mistakes and makes puzzles from them.',
        icon: '🔍',
        // Filled in at runtime from your game history.
        steps: [],
      },
    ],
  },
];

export const SESSIONS: Session[] = UNITS.flatMap((u) => u.sessions);
export const sessionById = (id: string) => SESSIONS.find((s) => s.id === id);
export const unitOf = (id: string) => UNITS.find((u) => u.sessions.some((s) => s.id === id))!;

// ---------- progress ----------

const KEY = 'catchess.school.v1';
type Store = { done: Record<string, number> };

function load(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { done: s?.done ?? {} };
  } catch {
    return { done: {} };
  }
}

/** Stars (1 to 3) for a finished session, or 0. */
export const sessionStars = (id: string) => load().done[id] ?? 0;

export function finishSession(id: string, stars: number) {
  const s = load();
  s.done[id] = Math.max(s.done[id] ?? 0, stars);
  localStorage.setItem(KEY, JSON.stringify(s));
}

export const doneCount = () => SESSIONS.filter((s) => s.id !== 'mygames' && sessionStars(s.id) > 0).length;
export const totalCount = () => SESSIONS.filter((s) => s.id !== 'mygames').length;

/** The next session in course order that you have not finished. */
export function nextSession(): Session | undefined {
  return SESSIONS.find((s) => s.id !== 'mygames' && !sessionStars(s.id));
}
