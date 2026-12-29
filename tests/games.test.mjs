import test from 'node:test';
import assert from 'node:assert/strict';

import {
  checkWinner,
  chooseBotMove,
  createTicTacToeState,
  getDefaultWinLength,
  makeMove,
  undoMove
} from '../public/js/games/tictactoe-engine.js';

import {
  createLogikState,
  evaluateGuess,
  generateSecretCode,
  submitGuess
} from '../public/js/games/logik-engine.js';

import {
  countSolutions,
  findConflicts,
  generateSudoku,
  isSolved
} from '../public/js/games/sudoku-engine.js';

import {
  ADJACENCY,
  MILLS,
  TOTAL_NODES,
  applyMove,
  chooseBotMove as chooseMlynBotMove,
  createMlynState,
  getLegalMoves,
  getRemovablePieces,
  getValidDestinations,
  undoMove as undoMlynMove
} from '../public/js/games/mlyn-engine.js';

import {
  applyMove as applyDotsMove,
  chooseBotMove as chooseDotsBotMove,
  countBoxSides,
  createDotsState,
  getAdjacentBoxes,
  getAvailableEdges,
  getHorizontalCount,
  getVerticalCount
} from '../public/js/games/dots-engine.js';

import {
  P1_STORE,
  P2_STORE,
  applyMove as applyMancalaMove,
  chooseBotMove as chooseMancalaBotMove,
  createMancalaState,
  getLegalMoves as getMancalaLegalMoves
} from '../public/js/games/mancala-engine.js';

test('Piškvorky+: predvolené dĺžky výherného radu', () => {
  assert.equal(getDefaultWinLength(3, 1), 3);
  assert.equal(getDefaultWinLength(5, 1), 4);
  assert.equal(getDefaultWinLength(5, 2), 4);
  assert.equal(getDefaultWinLength(5, 3), 3);
  assert.equal(getDefaultWinLength(7, 2), 4);
  assert.equal(getDefaultWinLength(7, 3), 4);
});

test('Piškvorky+: detekcia výhry na 3x3, 5x5 (vrátane 3 hráčov) a 7x7', () => {
  // 3x3 diagonal
  const b3 = [
    1, 2, 0,
    2, 1, 0,
    0, 0, 1
  ];
  const r3 = checkWinner(b3, 3, 3);
  assert.equal(r3.winner, 1);
  assert.deepEqual(r3.winLine, [0, 4, 8]);

  // 5x5 with 3 players, player 3 wins with 3 in a row (anti-diagonal)
  const b5 = new Array(25).fill(0);
  b5[0 * 5 + 4] = 3;
  b5[1 * 5 + 3] = 3;
  b5[2 * 5 + 2] = 3;
  const r5 = checkWinner(b5, 5, 3);
  assert.equal(r5.winner, 3);
  assert.deepEqual(r5.winLine, [4, 8, 12]);

  // 7x7 horizontal 4 in a row for player 2
  const b7 = new Array(49).fill(0);
  b7[3 * 7 + 1] = 2;
  b7[3 * 7 + 2] = 2;
  b7[3 * 7 + 3] = 2;
  b7[3 * 7 + 4] = 2;
  const r7 = checkWinner(b7, 7, 4);
  assert.equal(r7.winner, 2);
  assert.deepEqual(r7.winLine, [22, 23, 24, 25]);
});

test('Piškvorky+: Krok späť v 1P (dvojťah) aj 3P (jednoťah)', () => {
  let s1 = createTicTacToeState({ size: 3, playerCount: 1 });
  s1 = makeMove(s1, 0); // human
  s1 = makeMove(s1, 4); // bot
  assert.equal(s1.history.length, 2);
  s1 = undoMove(s1);
  assert.equal(s1.history.length, 0);
  assert.equal(s1.currentPlayer, 1);

  let s3 = createTicTacToeState({ size: 5, playerCount: 3 });
  s3 = makeMove(s3, 0);
  s3 = makeMove(s3, 1);
  s3 = makeMove(s3, 2);
  assert.equal(s3.currentPlayer, 1);
  s3 = undoMove(s3);
  assert.equal(s3.history.length, 2);
  assert.equal(s3.currentPlayer, 3);
});

test('Piškvorky+: bot Sova vždy vezme okamžitú výhru a zablokuje hrozbu', () => {
  // 3x3 immediate win for bot (2)
  const winBoard3 = [
    2, 2, 0,
    1, 1, 0,
    0, 0, 0
  ];
  assert.equal(chooseBotMove(winBoard3, 3, 3, 'owl', 2, 1), 2);

  // 3x3 immediate block for human (1)
  const blockBoard3 = [
    1, 1, 0,
    2, 0, 0,
    0, 0, 0
  ];
  assert.equal(chooseBotMove(blockBoard3, 3, 3, 'owl', 2, 1), 2);

  // 5x5 winLength 4 immediate win for bot (2)
  const winBoard5 = new Array(25).fill(0);
  winBoard5[10] = 2;
  winBoard5[11] = 2;
  winBoard5[12] = 2;
  assert.equal(chooseBotMove(winBoard5, 5, 4, 'owl', 2, 1), 13);

  // 7x7 winLength 4 immediate block for human (1)
  const blockBoard7 = new Array(49).fill(0);
  blockBoard7[1 * 7 + 2] = 1;
  blockBoard7[2 * 7 + 2] = 1;
  blockBoard7[3 * 7 + 2] = 1;
  const move7 = chooseBotMove(blockBoard7, 7, 4, 'owl', 2, 1);
  assert.ok(move7 === 0 * 7 + 2 || move7 === 4 * 7 + 2);
});

test('Logik: presné vyhodnotenie pre 3, 4 aj 5 pozícií vrátane duplicitných farieb', () => {
  // Length 3
  assert.deepEqual(evaluateGuess([0, 1, 2], [0, 1, 2]), { exact: 3, misplaced: 0 });
  assert.deepEqual(evaluateGuess([1, 1, 2], [1, 2, 1]), { exact: 1, misplaced: 2 });
  assert.deepEqual(evaluateGuess([0, 1, 2], [3, 4, 4]), { exact: 0, misplaced: 0 });

  // Length 4 tricky duplicates
  assert.deepEqual(evaluateGuess([0, 0, 1, 2], [0, 1, 0, 0]), { exact: 1, misplaced: 2 });
  assert.deepEqual(evaluateGuess([0, 0, 1, 2], [0, 3, 0, 0]), { exact: 1, misplaced: 1 });
  assert.deepEqual(evaluateGuess([0, 1, 2, 3], [0, 0, 0, 0]), { exact: 1, misplaced: 0 });
  assert.deepEqual(evaluateGuess([2, 2, 3, 3], [3, 3, 2, 2]), { exact: 0, misplaced: 4 });

  // Length 5 tricky duplicates
  assert.deepEqual(evaluateGuess([0, 1, 1, 2, 3], [1, 1, 0, 1, 4]), { exact: 1, misplaced: 2 });
  assert.deepEqual(evaluateGuess([4, 4, 4, 1, 2], [4, 2, 4, 4, 4]), { exact: 2, misplaced: 2 });
  assert.deepEqual(evaluateGuess([0, 1, 2, 3, 4], [0, 1, 2, 3, 4]), { exact: 5, misplaced: 0 });
});

test('Logik: generátor kódu bez opakovania a priebeh hry', () => {
  for (let i = 0; i < 20; i++) {
    const code = generateSecretCode({ codeLength: 5, colorCount: 8, allowDuplicates: false });
    assert.equal(code.length, 5);
    assert.equal(new Set(code).size, 5);
  }

  let state = createLogikState({ modeId: 'start', playerMode: 1 });
  state = { ...state, currentGuess: state.secret.slice() };
  state = submitGuess(state);
  assert.equal(state.phase, 'won');
  assert.equal(state.attempts.length, 1);
});

test('Mini Sudoku: generátor 4x4 a 6x6 (obe obtiažnosti) vracia platné mriežky s jediným riešením', () => {
  const configs = [
    [4, 'easy'],
    [4, 'medium'],
    [6, 'easy'],
    [6, 'medium']
  ];

  for (const [size, difficulty] of configs) {
    for (let trial = 0; trial < 5; trial++) {
      const generated = generateSudoku(size, difficulty);
      assert.equal(generated.puzzle.length, size * size);
      assert.equal(generated.solution.length, size * size);
      assert.equal(isSolved(generated.solution, size), true);
      assert.equal(findConflicts(generated.puzzle, size).size, 0);

      // Every clue matches solution
      let clues = 0;
      for (let i = 0; i < generated.puzzle.length; i++) {
        if (generated.puzzle[i] !== 0) {
          clues++;
          assert.equal(generated.puzzle[i], generated.solution[i]);
        }
      }
      assert.ok(clues > 0 && clues < size * size);

      // Strictly unique solution
      assert.equal(countSolutions(generated.puzzle, size, 2), 1);
    }
  }
});

test('Mini Sudoku: detekcia konfliktov v riadku, stĺpci a bloku', () => {
  const board = [
    1, 1, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0
  ];
  const conflicts = findConflicts(board, 4);
  assert.equal(conflicts.has(0), true);
  assert.equal(conflicts.has(1), true);
  assert.equal(conflicts.size, 2);
});

test('Mlyn: 16 mlynov a symetria susedov na 24 vrcholoch', () => {
  assert.equal(TOTAL_NODES, 24);
  assert.equal(MILLS.length, 16);
  assert.equal(ADJACENCY.length, 24);

  for (let u = 0; u < TOTAL_NODES; u++) {
    const neighbors = ADJACENCY[u];
    assert.ok(neighbors.length >= 2 && neighbors.length <= 4);
    assert.equal(new Set(neighbors).size, neighbors.length);
    for (const v of neighbors) {
      assert.notEqual(u, v);
      assert.ok(v >= 0 && v < TOTAL_NODES);
      assert.equal(ADJACENCY[v].includes(u), true, `Hrana ${u}-${v} nie je symetrická`);
    }

    const containingMills = MILLS.filter((m) => m.includes(u));
    assert.equal(containingMills.length, 2, `Vrchol ${u} musí patriť do presne 2 mlynov`);
  }

  for (const [a, b, c] of MILLS) {
    assert.equal(ADJACENCY[a].includes(b), true);
    assert.equal(ADJACENCY[b].includes(c), true);
  }
});

test('Mlyn: ochrana mlyna pri odoberaní vrátane výnimky keď sú všetky v mlynoch', () => {
  // Súper (2) má uzavretý mlyn [0, 1, 2] a jeden voľný kolík na 14
  const boardProtected = new Array(24).fill(0);
  boardProtected[0] = 2;
  boardProtected[1] = 2;
  boardProtected[2] = 2;
  boardProtected[14] = 2;
  assert.deepEqual(getRemovablePieces(boardProtected, 2), [14]);

  // Výnimka: všetky súperove kolíky sú v uzavretých mlynoch ([0, 1, 2] a [21, 22, 23])
  const boardAllMills = new Array(24).fill(0);
  boardAllMills[0] = 2;
  boardAllMills[1] = 2;
  boardAllMills[2] = 2;
  boardAllMills[21] = 2;
  boardAllMills[22] = 2;
  boardAllMills[23] = 2;
  assert.deepEqual(getRemovablePieces(boardAllMills, 2), [0, 1, 2, 21, 22, 23]);
});

test('Mlyn: skákanie pri 3 kolíkoch (zapnuté vs. vypnuté)', () => {
  const board = new Array(24).fill(0);
  board[0] = 1;
  board[2] = 1;
  board[21] = 1;
  board[1] = 2;
  board[9] = 2;
  board[3] = 2;
  board[4] = 2;

  const flyingState = {
    ...createMlynState({ playerCount: 2, allowFlying: true }),
    board,
    inHand: { 1: 0, 2: 0 },
    currentPlayer: 1
  };
  const flyTargets = getValidDestinations(flyingState, 0);
  assert.equal(flyTargets.length, 24 - 7);
  assert.equal(flyTargets.includes(23), true);

  const afterFly = applyMove(flyingState, { type: 'move', from: 0, to: 23 });
  assert.equal(afterFly.board[0], 0);
  assert.equal(afterFly.board[23], 1);

  const noFlyState = { ...flyingState, allowFlying: false };
  // Vrchol 0 má susedov 1 a 9, obaja sú obsadení
  assert.deepEqual(getValidDestinations(noFlyState, 0), []);
});

test('Mlyn: detekcia výhry pri zablokovaní a Krok späť v 1P režime', () => {
  // Hráč 2 má 4 kolíky (nemôže skákať) a všetky budú zablokované po ťahu hráča 1 z 10 na 3
  const board = new Array(24).fill(0);
  // Súper (2) v hornom rohu 0, 1, 2 a 9
  board[0] = 2;
  board[1] = 2;
  board[2] = 2;
  board[9] = 2;
  // Blokujúce kolíky hráča 1: 4 (blokuje 1), 14 (blokuje 2), 21 (blokuje 9), 18 (posúva sa na 10 -> blokuje 9)
  board[4] = 1;
  board[14] = 1;
  board[21] = 1;
  board[18] = 1;

  let state = {
    ...createMlynState({ playerCount: 2, allowFlying: true }),
    board,
    inHand: { 1: 0, 2: 0 },
    currentPlayer: 1
  };

  state = applyMove(state, { type: 'move', from: 18, to: 10 });
  assert.equal(state.winner, 1);
  assert.equal(state.winReason, 'blocked');
  assert.equal(getLegalMoves(state).length, 0);

  // Undo v 1P vráti celý dvojťah
  let s1 = createMlynState({ playerCount: 1, humanPlayer: 1 });
  s1 = applyMove(s1, { type: 'place', to: 4 });  // človek
  s1 = applyMove(s1, { type: 'place', to: 10 }); // bot
  assert.equal(s1.history.length, 2);
  s1 = undoMlynMove(s1);
  assert.equal(s1.history.length, 0);
  assert.equal(s1.currentPlayer, 1);
  assert.equal(s1.board[4], 0);
  assert.equal(s1.board[10], 0);
});

test('Mlyn: bot Sova vždy uzavrie dostupný mlyn', () => {
  // Fáza kladenia: bot (2) má 0 a 1, pole 2 je voľné -> musí položiť na 2
  const placeBoard = new Array(24).fill(0);
  placeBoard[0] = 2;
  placeBoard[1] = 2;
  placeBoard[4] = 1;
  placeBoard[10] = 1;

  const placeState = {
    ...createMlynState({ playerCount: 1, botDifficulty: 'owl', humanPlayer: 1 }),
    board: placeBoard,
    inHand: { 1: 7, 2: 7 },
    currentPlayer: 2
  };
  const placeMove = chooseMlynBotMove(placeState, 'owl');
  assert.deepEqual(placeMove, { type: 'place', to: 2 });

  // Fáza posúvania: bot (2) má 3, 4 a 13 (sused 5) -> musí presunúť 13 -> 5 a uzavrieť [3, 4, 5]
  const moveBoard = new Array(24).fill(0);
  moveBoard[3] = 2;
  moveBoard[4] = 2;
  moveBoard[13] = 2;
  moveBoard[19] = 2;
  moveBoard[0] = 1;
  moveBoard[9] = 1;
  moveBoard[21] = 1;
  moveBoard[22] = 1;

  const moveState = {
    ...createMlynState({ playerCount: 1, botDifficulty: 'owl', humanPlayer: 1 }),
    board: moveBoard,
    inHand: { 1: 0, 2: 0 },
    currentPlayer: 2
  };
  const slideMove = chooseMlynBotMove(moveState, 'owl');
  assert.deepEqual(slideMove, { type: 'move', from: 13, to: 5 });
});

test('Bodky a štvorčeky: geometria 4x4 a 6x6, uzavretie 1 aj 2 štvorčekov a ťah znova', () => {
  const s4 = createDotsState({ size: 4, playerCount: 2 });
  assert.equal(s4.hEdges.length, getHorizontalCount(4));
  assert.equal(s4.hEdges.length, 20);
  assert.equal(s4.vEdges.length, getVerticalCount(4));
  assert.equal(s4.vEdges.length, 20);
  assert.equal(s4.boxes.length, 16);

  const s6 = createDotsState({ size: 6, playerCount: 1, botDifficulty: 'hard' });
  assert.equal(s6.hEdges.length, 42);
  assert.equal(s6.vEdges.length, 42);
  assert.equal(s6.boxes.length, 36);

  // Hráč 1 zahrá neuzatvárajúcu hranu -> striedanie na hráča 2
  let state = applyDotsMove(s4, { type: 'h', index: 0 }); // horná hrana štvorčeka (0,0)
  assert.equal(state.currentPlayer, 2);
  assert.equal(state.scores[1], 0);

  // Pripravíme dva susedné štvorčeky (0,0) a (0,1), ktorým chýba iba spoločná zvislá hrana v[1]
  // Štvorček (0,0): h[0], h[4], v[0], v[1]
  // Štvorček (0,1): h[1], h[5], v[1], v[2]
  state = applyDotsMove(state, { type: 'h', index: 4 }); // hráč 2
  state = applyDotsMove(state, { type: 'v', index: 0 }); // hráč 1
  state = applyDotsMove(state, { type: 'h', index: 1 }); // hráč 2
  state = applyDotsMove(state, { type: 'h', index: 5 }); // hráč 1
  state = applyDotsMove(state, { type: 'v', index: 2 }); // hráč 2 -> teraz ide hráč 1
  assert.equal(state.currentPlayer, 1);

  // Hráč 1 zahrá spoločnú hranu v[1] -> uzavrie oba štvorčeky naraz a zostáva na ťahu
  state = applyDotsMove(state, { type: 'v', index: 1 });
  assert.equal(state.scores[1], 2);
  assert.equal(state.boxes[0], 1);
  assert.equal(state.boxes[1], 1);
  assert.deepEqual(state.lastMove.closedBoxes, [0, 1]);
  assert.equal(state.currentPlayer, 1);
});

test('Bodky a štvorčeky: ťažký bot uzavrie štvorček, inak hrá bezpečne a obetuje najkratšiu reťaz', () => {
  // 1) Pravidlo 1: existuje štvorček s 3 stranami -> bot (ľahký aj ťažký) ho musí uzavrieť
  let s = createDotsState({ size: 4, playerCount: 1, botDifficulty: 'hard' });
  s.hEdges[0] = 1;
  s.hEdges[4] = 2;
  s.vEdges[0] = 1;
  s.currentPlayer = 2;

  const hardClose = chooseDotsBotMove(s, 'hard', () => 0);
  const easyClose = chooseDotsBotMove(s, 'easy', () => 0);
  assert.deepEqual(hardClose, { type: 'v', index: 1 });
  assert.deepEqual(easyClose, { type: 'v', index: 1 });

  // 2) Pravidlo 2: ťažký bot sa vyhne vytvoreniu 3. strany, ak existujú bezpečné hrany
  let sSafe = createDotsState({ size: 4, playerCount: 1, botDifficulty: 'hard' });
  sSafe.hEdges[0] = 1;
  sSafe.vEdges[0] = 1; // štvorček 0 má 2 strany -> hrany h[4] a v[1] sú nebezpečné
  sSafe.currentPlayer = 2;
  for (let i = 0; i < 15; i++) {
    const move = chooseDotsBotMove(sSafe, 'hard');
    const adj = getAdjacentBoxes(4, move);
    for (const b of adj) {
      assert.notEqual(countBoxSides(sSafe.hEdges, sSafe.vEdges, 4, b), 2);
    }
  }

  // 3) Pravidlo 3: keď sú všetky voľné hrany nebezpečné, ťažký bot otvorí najkratšiu reťaz
  // Vytvoríme 4x4 dosku, kde všetky štvorčeky sú uzavreté okrem:
  // - 1 izolovaného štvorčeka (box 0, s 2 stranami) -> obetuje 1 štvorček
  // - 2-štvorčekovej reťaze (box 14 a box 15, obe po 2 stranách so spoločnou voľnou hranou) -> obetuje 2 štvorčeky
  const sChain = createDotsState({ size: 4, playerCount: 1, botDifficulty: 'hard' });
  sChain.hEdges.fill(1);
  sChain.vEdges.fill(1);
  sChain.boxes.fill(1);

  // Otvoríme box 0 (r=0,c=0): uvoľníme h[0] a v[0] (2 strany zostávajú -> reťaz dĺžky 1)
  sChain.boxes[0] = 0;
  sChain.hEdges[0] = 0;
  sChain.vEdges[0] = 0;

  // Otvoríme box 14 (r=3,c=2) a box 15 (r=3,c=3) ako 2-box reťaz:
  // spoločná hrana medzi (3,2) a (3,3) je v[3*5 + 3] = v[18]
  // vonkajšia hrana box 14: h[4*4 + 2] = h[18]
  // vonkajšia hrana box 15: v[3*5 + 4] = v[19]
  sChain.boxes[14] = 0;
  sChain.boxes[15] = 0;
  sChain.vEdges[18] = 0;
  sChain.hEdges[18] = 0;
  sChain.vEdges[19] = 0;
  sChain.currentPlayer = 2;

  const sacrifice = chooseDotsBotMove(sChain, 'hard', () => 0);
  const isShortChain =
    (sacrifice.type === 'h' && sacrifice.index === 0) ||
    (sacrifice.type === 'v' && sacrifice.index === 0);
  assert.equal(isShortChain, true, `Očakával sa výber najkratšej reťaze (box 0), ale bot zvolil ${JSON.stringify(sacrifice)}`);
});

test('Bodky a štvorčeky: kompletná partia skončí výhrou alebo remízou so správnym súčtom bodov', () => {
  let state = createDotsState({ size: 4, playerCount: 1, botDifficulty: 'hard' });
  let steps = 0;
  while (!state.winner && steps < 100) {
    const move = chooseDotsBotMove(state, 'hard', () => 0.25);
    assert.ok(move);
    state = applyDotsMove(state, move);
    steps++;
  }
  assert.ok(state.winner === 1 || state.winner === 2 || state.winner === 'draw');
  assert.equal(state.scores[1] + state.scores[2], 16);
  assert.equal(getAvailableEdges(state).length, 0);
});

test('Mankala: počiatočný stav, extra ťah a preskočenie súperovho domčeka', () => {
  const s0 = createMancalaState({ playerCount: 2 });
  assert.equal(s0.pits.length, 14);
  assert.equal(s0.pits.reduce((a, b) => a + b, 0), 48);
  assert.equal(s0.pits[P1_STORE], 0);
  assert.equal(s0.pits[P2_STORE], 0);

  // Hráč 1 z jamky 2 (4 kamienky) -> 3, 4, 5, 6 (vlastný domček) => extra ťah
  const s1 = applyMancalaMove(s0, 2);
  assert.deepEqual(s1.lastMove.steps, [3, 4, 5, 6]);
  assert.equal(s1.lastMove.extraTurn, true);
  assert.equal(s1.currentPlayer, 1);
  assert.equal(s1.pits[P1_STORE], 1);

  // Preskočenie súperovho domčeka (index 13): hráč 1 má 9 kamienkov v jamke 5
  const skipState = {
    ...createMancalaState({ playerCount: 2 }),
    pits: [1, 1, 0, 0, 0, 9, 0, 1, 1, 1, 1, 1, 1, 0],
    currentPlayer: 1
  };
  const afterSkip = applyMancalaMove(skipState, 5);
  assert.deepEqual(afterSkip.lastMove.steps, [6, 7, 8, 9, 10, 11, 12, 0, 1]);
  assert.equal(afterSkip.pits[P2_STORE], 0);
  assert.equal(afterSkip.pits[P1_STORE], 1);
  assert.equal(afterSkip.pits[0], 2);
  assert.equal(afterSkip.pits[1], 2);
  assert.equal(afterSkip.currentPlayer, 2);
});

test('Mankala: zajatie pri dopade do prázdnej vlastnej jamky a bez zajatia pri prázdnej protiľahlej', () => {
  // Hráč 1 z jamky 0 (2 kamienky) -> dopadne do prázdnej jamky 2, protiľahlá jamka 10 má 5 kamienkov
  const captureState = {
    ...createMancalaState({ playerCount: 2 }),
    pits: [2, 1, 0, 1, 1, 1, 0, 1, 1, 1, 5, 1, 1, 0],
    currentPlayer: 1
  };
  const afterCap = applyMancalaMove(captureState, 0);
  assert.equal(afterCap.lastMove.captured, 6);
  assert.equal(afterCap.lastMove.capturedFrom, 10);
  assert.equal(afterCap.pits[2], 0);
  assert.equal(afterCap.pits[10], 0);
  assert.equal(afterCap.pits[P1_STORE], 6);
  assert.equal(afterCap.currentPlayer, 2);

  // Protiľahlá jamka 10 je prázdna -> zajatie nenastane
  const noCapState = {
    ...createMancalaState({ playerCount: 2 }),
    pits: [2, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0],
    currentPlayer: 1
  };
  const afterNoCap = applyMancalaMove(noCapState, 0);
  assert.equal(afterNoCap.lastMove.captured, 0);
  assert.equal(afterNoCap.pits[2], 1);
  assert.equal(afterNoCap.pits[P1_STORE], 0);
});

test('Mankala: koniec hry so zhrnutím zvyšných kamienkov a remízou', () => {
  // Hráč 1 vyprázdni poslednú jamku 5 (1 kamienok do domčeka 6) -> hráč 2 získa zvyšných 4 kamienkov
  const endState = {
    ...createMancalaState({ playerCount: 2 }),
    pits: [0, 0, 0, 0, 0, 1, 23, 1, 1, 1, 1, 0, 0, 20],
    currentPlayer: 1
  };
  const finished = applyMancalaMove(endState, 5);
  assert.equal(finished.winner, 'draw');
  assert.equal(finished.pits[P1_STORE], 24);
  assert.equal(finished.pits[P2_STORE], 24);
  assert.equal(finished.lastMove.endedByEmptySide, true);
  assert.equal(getMancalaLegalMoves(finished).length, 0);
});

test('Mankala: Minimax bot nájde zjavné zajatie a kompletná partia skončí korektne', () => {
  // Bot (hráč 2) má možnosť zajať 10 súperových kamienkov ťahom z jamky 7 (1 kamienok -> prázdna 8, protiľahlá 4 má 10)
  const tacticState = {
    ...createMancalaState({ playerCount: 1, botDifficulty: 'hard' }),
    pits: [1, 1, 1, 1, 10, 1, 5, 1, 0, 1, 1, 1, 2, 5],
    currentPlayer: 2
  };
  const best = chooseMancalaBotMove(tacticState, 'hard', () => 0);
  assert.equal(best, 7);

  // Kompletná partia bot vs bot
  let state = createMancalaState({ playerCount: 1, botDifficulty: 'hard' });
  let turns = 0;
  while (!state.winner && turns < 200) {
    const diff = state.currentPlayer === 1 ? 'easy' : 'hard';
    const pit = chooseMancalaBotMove(state, diff, () => 0.4);
    assert.notEqual(pit, null);
    state = applyMancalaMove(state, pit);
    turns++;
  }
  assert.ok(state.winner === 1 || state.winner === 2 || state.winner === 'draw');
  assert.equal(state.pits[P1_STORE] + state.pits[P2_STORE], 48);
});
