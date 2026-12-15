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
