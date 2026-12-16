// The coach's gambit library: sharp openings where you give a pawn (or more) for a fast attack.
// Each line is in SAN from the start; notes explain the key moves (by index in `moves`).
export interface Gambit {
  id: string;
  name: string;
  /** Who plays the gambit. */
  side: 'w' | 'b';
  /** Against what the opponent plays, for the explorer. */
  vs: string;
  moves: string[];
  idea: string;
  plans: string[];
  /** A trap to know, if there is a famous one. */
  trap?: string;
  notes: Record<number, string>;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
}

const m = (s: string) => s.split(' ');

export const GAMBITS: Gambit[] = [
  {
    id: 'queens', name: "Queen's Gambit", side: 'w', vs: '1...d5', level: 'Beginner',
    moves: m('d4 d5 c4 dxc4 e3 Nf6 Bxc4 e6 Nf3 c5 O-O'),
    idea: 'Offer the c-pawn to pull Black\'s d-pawn away from the centre. If Black takes, you get the pawn back with Bxc4 and a big centre.',
    plans: ['Win the pawn back with e3 and Bxc4.', 'Castle quickly, then push e4 when you can.', 'Your bishop on c4 aims at f7 and e6.'],
    trap: 'If Black tries to keep the pawn with ...b5, a4! breaks the pawn chain and the c4 pawn usually falls.',
    notes: { 2: 'c4 offers the pawn. It is not a real sacrifice: you usually win it back.', 4: 'e3 opens the bishop\'s path to c4.', 6: 'Bxc4: the pawn is back and your bishop is active.', 10: 'Castle and your king is safe. Next, aim for e4 or a queenside attack.' },
  },
  {
    id: 'evans', name: 'Evans Gambit', side: 'w', vs: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5', level: 'Intermediate',
    moves: m('e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O'),
    idea: 'Give the b-pawn to chase Black\'s bishop with tempo, then build a big centre with c3 and d4 while Black\'s king is still in the middle.',
    plans: ['c3 and d4 to open the centre fast.', 'Castle and bring the rook to e1.', 'Aim at f7 with Bc4, Qb3 and Ng5.'],
    trap: 'After ...Bxb4 c3 Ba5 d4, Black must be careful: Qb3 hits f7 and b7 at the same time.',
    notes: { 6: 'b4! offers the pawn so c3 comes with a hit on the bishop.', 8: 'c3 attacks the bishop and prepares d4.', 10: 'd4 opens the centre while Black is behind in development.', 12: 'Castle: you are a pawn down but miles ahead in development.' },
  },
  {
    id: 'scotch', name: 'Scotch Gambit', side: 'w', vs: '1.e4 e5 2.Nf3 Nc6', level: 'Beginner',
    moves: m('e4 e5 Nf3 Nc6 d4 exd4 Bc4 Bc5 c3 Nf6 e5'),
    idea: 'Open the centre at once with d4, then develop the bishop to c4 instead of taking the pawn back. Fast pieces, open lines, pressure on f7.',
    plans: ['Bc4 aims at f7, the weakest square near Black\'s king.', 'c3 offers a second pawn to open the d-file.', 'e5 kicks the knight from f6, Black\'s best defender.'],
    trap: 'If Black plays ...Nf6 too early, e5 hits the knight and Ng5 can follow with ideas on f7.',
    notes: { 4: 'd4 strikes the centre right away.', 6: 'Bc4: develop first, take the pawn back later.', 8: 'c3: gambit another pawn for quick development.', 10: 'e5 kicks the f6 knight.' },
  },
  {
    id: 'danish', name: 'Danish Gambit', side: 'w', vs: '1.e4 e5', level: 'Intermediate',
    moves: m('e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2'),
    idea: 'Give TWO pawns for two bishops raking across the board at Black\'s king. Pure attack.',
    plans: ['Bishops on c4 and b2 hit f7 and g7.', 'Develop the knights, castle, then pile onto Black\'s king.', 'Black often grabs too much and gets mated.'],
    trap: 'After ...Nf6?? the f7 square and the long diagonal can collapse together. Watch for Bxf7+ ideas.',
    notes: { 2: 'd4: open the centre.', 4: 'c3: offer the first pawn.', 6: 'Bc4: develop with an eye on f7, offering a second pawn.', 8: 'Bxb2: two bishops aimed at Black\'s king. Two pawns down, but scary.' },
  },
  {
    id: 'smithmorra', name: 'Smith-Morra Gambit', side: 'w', vs: 'the Sicilian (1...c5)', level: 'Intermediate',
    moves: m('e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4'),
    idea: 'Against the Sicilian, give a pawn to get open c- and d-files and much faster development.',
    plans: ['Nxc3, Nf3, Bc4, O-O, Qe2 and Rd1: a classic set-up.', 'Use the open c- and d-files for your rooks.', 'Look for e5 and Nd5 tricks.'],
    trap: 'If Black plays ...Nf6 too soon, e5 can win time; and Nd5 often jumps in with threats.',
    notes: { 2: 'd4 hits the c5 pawn.', 4: 'c3 offers the pawn.', 6: 'Nxc3: the knight comes out with tempo.', 10: 'Bc4 aims at f7. Castle next.' },
  },
  {
    id: 'vienna', name: 'Vienna Gambit', side: 'w', vs: '1.e4 e5 2.Nc3 Nf6', level: 'Intermediate',
    moves: m('e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3'),
    idea: 'Like the King\'s Gambit but safer: Nc3 first, then f4 to open the f-file for your rook.',
    plans: ['fxe5 grabs space and kicks the f6 knight.', 'Nf3, d3 and Be2: a solid set-up.', 'Castle kingside and use the half-open f-file.'],
    notes: { 4: 'f4: the gambit! Attack e5 and open the f-file.', 6: 'fxe5 gains space.', 8: 'Nf3 protects the e5 pawn and develops.' },
  },
  {
    id: 'kings', name: "King's Gambit", side: 'w', vs: '1.e4 e5', level: 'Advanced',
    moves: m('e4 e5 f4 exf4 Nf3 d6 d4 g5 h4'),
    idea: 'The romantic gambit: give the f-pawn to rip open the f-file and take the centre with d4.',
    plans: ['Nf3 stops ...Qh4+.', 'd4 and Bxf4 to get the pawn back with a big centre.', 'h4 attacks Black\'s pawn chain if they defend with ...g5.'],
    notes: { 2: 'f4 offers the pawn to deflect e5.', 4: 'Nf3 stops the queen check on h4.', 6: 'd4: take the centre.', 8: 'h4 hits the g5 pawn.' },
  },
  {
    id: 'friedliver', name: 'Fried Liver Attack', side: 'w', vs: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6', level: 'Beginner',
    moves: m('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3'),
    idea: 'Hit f7 with Ng5. If Black recaptures on d5 with the knight, sacrifice the knight on f7 and drag the king into the open.',
    plans: ['Ng5 attacks f7 twice.', 'Nxf7! Kxf7 Qf3+ forces the king forward.', 'Bring every piece to attack: Nc3, d4, O-O, Re1.'],
    trap: 'Black should play 5...Na5 instead of 5...Nxd5. If they take with the knight, the Fried Liver is on!',
    notes: { 6: 'Ng5: now f7 is attacked twice.', 10: 'Nxf7!! the sacrifice.', 12: 'Qf3+ forks the king and the d5 knight.', 14: 'Nc3 piles on the pinned knight.' },
  },
  {
    id: 'stafford', name: 'Stafford Gambit', side: 'b', vs: '1.e4 e5 2.Nf3 Nf6', level: 'Beginner',
    moves: m('e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5'),
    idea: 'Give the e-pawn for super-fast development and nasty traps aimed at f2 and White\'s king.',
    plans: ['...Bc5 and ...Ng4 hit f2.', '...Qh4 or ...Qd4 to join the attack.', 'Castle long sometimes and throw pawns at White\'s king.'],
    trap: 'If White plays Be2?? after ...Bc5, ...Bxf2+ Kxf2 Nxe4+ wins the queen back with interest. And after d3 Bc5 Bg5?? Nxe4! wins.',
    notes: { 5: '...Nc6!? offers the e-pawn: the Stafford.', 7: '...dxc6 opens lines for the queen and bishop.', 9: '...Bc5: aim straight at f2.' },
  },
  {
    id: 'traxler', name: 'Traxler Counterattack', side: 'b', vs: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5', level: 'Advanced',
    moves: m('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 Nxf7 Bxf2+'),
    idea: 'Ignore the attack on f7 and counter-attack f2 instead. Wild and dangerous for both kings.',
    plans: ['...Bxf2+ drags White\'s king out.', 'Your queen and knights swarm White\'s king.', 'Know the lines: one slip and someone gets mated.'],
    notes: { 7: '...Bc5!? lets White take on f7.', 9: '...Bxf2+! counter-sacrifice.' },
  },
  {
    id: 'budapest', name: 'Budapest Gambit', side: 'b', vs: '1.d4 Nf6 2.c4', level: 'Intermediate',
    moves: m('d4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+'),
    idea: 'Against 1.d4 and 2.c4, hit back with ...e5. The knight goes to g4 and you usually win the e5 pawn back.',
    plans: ['...Ng4 and ...Nc6 attack e5.', '...Bb4+ develops with check.', '...Qe7 and ...Ngxe5 to collect the pawn.'],
    trap: 'After 4.e4?! the knight jumps back with ...Nxe5. And watch for ...Bb4+ forking ideas on the king and the queen.',
    notes: { 3: '...e5!? the gambit.', 5: '...Ng4 hits the e5 pawn.', 7: '...Nc6 adds a second attacker.', 9: '...Bb4+: develop with check.' },
  },
  {
    id: 'benko', name: 'Benko Gambit', side: 'b', vs: '1.d4 Nf6 2.c4 c5 3.d5', level: 'Advanced',
    moves: m('d4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 Bxa6'),
    idea: 'A long-term gambit: give a pawn on the queenside for open a- and b-files and lasting pressure.',
    plans: ['Rooks on a8 and b8 pressure the queenside.', 'Fianchetto the bishop on g7 for the long diagonal.', 'Even an endgame is good for you: the pressure stays.'],
    notes: { 5: '...b5! the gambit.', 7: '...a6 offers a second pawn to open files.', 9: '...Bxa6: the bishop gets a great diagonal.' },
  },
  {
    id: 'albin', name: 'Albin Countergambit', side: 'b', vs: "the Queen's Gambit (1.d4 d5 2.c4)", level: 'Intermediate',
    moves: m('d4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Be6'),
    idea: 'Answer the Queen\'s Gambit with a gambit of your own. The d4 pawn cramps White and sets traps.',
    plans: ['The d4 pawn is a bone in White\'s throat.', '...Nc6, ...Be6 or ...Bg4, ...Qd7 and castle long.', 'Attack White\'s king with ...h5-h4.'],
    trap: 'The Lasker Trap: if White plays e3?? then ...Bb4+ Bd2 dxe3! and after Bxb4 exf2+ Ke2 fxg1=N+! Black wins.',
    notes: { 3: '...e5!? the Albin.', 5: '...d4: the pawn cramps White.', 7: '...Nc6 attacks e5.' },
  },
  {
    id: 'marshall', name: 'Marshall Attack', side: 'b', vs: 'the Ruy Lopez (1.e4 e5 2.Nf3 Nc6 3.Bb5)', level: 'Advanced',
    moves: m('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6'),
    idea: 'The famous grandmaster gambit: give the e-pawn for a huge kingside attack against White\'s castled king.',
    plans: ['...Bd6, ...Qh4 and ...Bg4 all aim at White\'s king.', 'Your pieces come out faster than White\'s queenside ones.', 'Even top players fear it.'],
    notes: { 15: '...d5! the Marshall.', 21: '...c6: protect the knight, then ...Bd6 and ...Qh4.' },
  },
];

export const gambitById = (id: string | null | undefined) => GAMBITS.find((g) => g.id === id) ?? null;

/** Gambits whose line the game has followed so far, longest match first. */
export function gambitsMatching(history: string[]) {
  return GAMBITS.filter((g) => history.length <= g.moves.length && history.every((s, i) => g.moves[i] === s));
}

/**
 * The book move for `side` to play next, if the game is following one of its gambits.
 * The studied gambit wins; otherwise the first that matches.
 */
export function bookMove(history: string[], side: 'w' | 'b', study: string | null) {
  const cands = gambitsMatching(history).filter((g) => g.side === side && g.moves.length > history.length);
  const g = cands.find((x) => x.id === study) ?? cands[0];
  if (!g) return null;
  return { gambit: g, san: g.moves[history.length], note: g.notes[history.length] ?? null };
}

/** The gambit the game has just entered: the whole defining move sequence has been played. */
export function gambitReached(history: string[]) {
  return GAMBITS.find((g) => {
    const key = Math.min(g.moves.length, Number(Object.keys(g.notes)[0] ?? 0) + 1);
    return history.length === key && g.moves.slice(0, key).every((s, i) => history[i] === s);
  }) ?? null;
}
