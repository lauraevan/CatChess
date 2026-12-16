// Short chess lessons for the Coach page: a position, the key move, and why it works.
export interface Lesson {
  id: string;
  group: 'Basics' | 'Tactics' | 'Checkmates' | 'Endgames';
  title: string;
  text: string;
  fen: string;
  move: string; // UCI
  after: string;
}

export const LESSONS: Lesson[] = [
  {
    id: 'centre', group: 'Basics', title: 'Take the centre',
    text: 'The four middle squares (d4, e4, d5, e5) are the most important on the board. Pieces in the centre reach more squares. Start with a centre pawn.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', move: 'e2e4',
    after: 'e4 grabs the centre and opens lines for your queen and bishop.',
  },
  {
    id: 'develop', group: 'Basics', title: 'Develop, then castle',
    text: 'In the opening, bring out knights and bishops before moving the same piece twice, then castle to keep your king safe. Don\'t rush the queen out.',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', move: 'e1g1',
    after: 'Castling: the king hides behind pawns and the rook joins the game. Done in one move.',
  },
  {
    id: 'cct', group: 'Basics', title: 'Checks, captures, threats',
    text: 'Before every move, look at all checks, all captures and all threats, for BOTH sides. Most games at every level are won by spotting a loose piece.',
    fen: '4k3/8/8/4n3/8/2B5/8/4K3 w - - 0 1', move: 'c3e5',
    after: 'The knight was undefended. Bxe5 wins it for free.',
  },
  {
    id: 'fork', group: 'Tactics', title: 'The fork',
    text: 'A fork is one piece attacking two things at once. Knights are the best forkers because they jump. Look for squares that hit the king and something big.',
    fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', move: 'd5c7',
    after: 'Nc7+ checks the king and attacks the rook. The king must move, then Nxa8.',
  },
  {
    id: 'pin', group: 'Tactics', title: 'The pin',
    text: 'A pin attacks a piece that cannot move because something more valuable is behind it. A piece pinned to the king cannot move at all.',
    fen: '4k3/8/8/4n3/8/8/5P2/R5K1 w - - 0 1', move: 'a1e1',
    after: 'Re1 pins the knight to the king. Next f4 attacks it, and it cannot run away.',
  },
  {
    id: 'skewer', group: 'Tactics', title: 'The skewer',
    text: 'A skewer is a pin in reverse: attack the big piece first, and when it moves, take the piece behind it.',
    fen: 'q7/7B/2k5/8/8/8/8/6K1 w - - 0 1', move: 'h7e4',
    after: 'Be4+ checks the king. It must step aside, then Bxa8 wins the queen.',
  },
  {
    id: 'discovered', group: 'Tactics', title: 'Discovered attack',
    text: 'Move one piece out of the way to uncover an attack from the piece behind it. Now you have two attacks in one move.',
    fen: '4k3/8/8/8/q3N3/8/8/4R1K1 w - - 0 1', move: 'e4c3',
    after: 'Nc3 uncovers check from the rook AND attacks the queen. Black can\'t deal with both.',
  },
  {
    id: 'backrank', group: 'Checkmates', title: 'Back-rank mate',
    text: 'A king stuck behind its own pawns can be mated on the back rank by a rook or queen. Give your king an escape square (luft) like h3 or g6.',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', move: 'd1d8',
    after: 'Rd8#. The pawns on f7, g7 and h7 trap their own king.',
  },
  {
    id: 'smothered', group: 'Checkmates', title: 'Smothered mate',
    text: 'When a king is surrounded by its own pieces, a single knight can deliver mate.',
    fen: 'r5rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', move: 'g5f7',
    after: 'Nf7#. The king has no squares: its own rook and pawns block it in.',
  },
  {
    id: 'scholar', group: 'Checkmates', title: "Scholar's mate (and how to stop it)",
    text: 'The queen and bishop both hit f7, the square only the king defends. Beginners fall for it all the time. Defend with ...g6, ...Qe7 or ...Nf6 in time.',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', move: 'h5f7',
    after: 'Qxf7#. Black played ...Nf6?? attacking the queen but forgot about f7.',
  },
  {
    id: 'promote', group: 'Endgames', title: 'Push passed pawns',
    text: 'In the endgame a pawn with no enemy pawns in front of it (a passed pawn) can become a queen. Kings become fighters too: bring yours to the centre.',
    fen: '8/5P2/8/8/8/2k5/8/4K3 w - - 0 1', move: 'f7f8q',
    after: 'f8=Q: a new queen, and an easy win.',
  },
  {
    id: 'ladder', group: 'Endgames', title: 'The ladder mate',
    text: 'Two rooks (or a rook and a queen) mate a lone king by taking turns cutting it off, one rank at a time.',
    fen: '6k1/R7/1R6/8/8/8/8/6K1 w - - 0 1', move: 'b6b8',
    after: 'Rb8#. The a7 rook guards the 7th rank, the b8 rook gives mate on the 8th.',
  },
];
