export function getBoxDimensions(size) {
  if (size === 4) return { boxRows: 2, boxCols: 2 };
  if (size === 6) return { boxRows: 2, boxCols: 3 };
  throw new Error(`Unsupported Mini Sudoku size: ${size}`);
}

export function isValidPlacement(board, size, row, col, value) {
  if (value < 1 || value > size) return false;
  const { boxRows, boxCols } = getBoxDimensions(size);

  for (let c = 0; c < size; c++) {
    if (c !== col && board[row * size + c] === value) return false;
  }

  for (let r = 0; r < size; r++) {
    if (r !== row && board[r * size + col] === value) return false;
  }

  const startR = Math.floor(row / boxRows) * boxRows;
  const startC = Math.floor(col / boxCols) * boxCols;
  for (let r = startR; r < startR + boxRows; r++) {
    for (let c = startC; c < startC + boxCols; c++) {
      if ((r !== row || c !== col) && board[r * size + c] === value) return false;
    }
  }

  return true;
}

export function findConflicts(board, size) {
  const conflicts = new Set();
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const val = board[idx];
      if (val === 0) continue;
      if (!isValidPlacement(board, size, r, c, val)) {
        conflicts.add(idx);
      }
    }
  }
  return conflicts;
}

export function isSolved(board, size) {
  if (!Array.isArray(board) || board.length !== size * size) return false;
  for (let i = 0; i < board.length; i++) {
    if (board[i] < 1 || board[i] > size) return false;
  }
  return findConflicts(board, size).size === 0;
}

function getCandidates(board, size, row, col) {
  const list = [];
  for (let v = 1; v <= size; v++) {
    if (isValidPlacement(board, size, row, col, v)) list.push(v);
  }
  return list;
}

export function countSolutions(boardInput, size, limit = 2) {
  const board = boardInput.slice();
  let count = 0;

  function solve() {
    if (count >= limit) return;

    // Pick empty cell with Minimum Remaining Values (MRV)
    let bestIdx = -1;
    let bestCandidates = null;
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== 0) continue;
      const r = Math.floor(i / size);
      const c = i % size;
      const candidates = getCandidates(board, size, r, c);
      if (candidates.length === 0) return;
      if (bestCandidates === null || candidates.length < bestCandidates.length) {
        bestIdx = i;
        bestCandidates = candidates;
        if (candidates.length === 1) break;
      }
    }

    if (bestIdx === -1) {
      count++;
      return;
    }

    for (const val of bestCandidates) {
      board[bestIdx] = val;
      solve();
      if (count >= limit) {
        board[bestIdx] = 0;
        return;
      }
    }
    board[bestIdx] = 0;
  }

  solve();
  return count;
}

function shuffleArray(arr, rng) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function generateSolvedBoard(size, rng = Math.random) {
  const board = new Array(size * size).fill(0);
  const values = [];
  for (let v = 1; v <= size; v++) values.push(v);

  function fill(idx) {
    if (idx === board.length) return true;
    const r = Math.floor(idx / size);
    const c = idx % size;
    const order = shuffleArray(values, rng);
    for (const val of order) {
      if (isValidPlacement(board, size, r, c, val)) {
        board[idx] = val;
        if (fill(idx + 1)) return true;
        board[idx] = 0;
      }
    }
    return false;
  }

  fill(0);
  return board;
}

function getTargetBlanks(size, difficulty) {
  if (size === 4) {
    return difficulty === 'medium' ? 10 : 6;
  }
  return difficulty === 'medium' ? 20 : 14;
}

export function generateSudoku(size = 4, difficulty = 'easy', rng = Math.random) {
  const safeSize = size === 6 ? 6 : 4;
  const safeDifficulty = difficulty === 'medium' ? 'medium' : 'easy';
  const { boxRows, boxCols } = getBoxDimensions(safeSize);

  const solution = generateSolvedBoard(safeSize, rng);
  const puzzle = solution.slice();
  const targetBlanks = getTargetBlanks(safeSize, safeDifficulty);

  const indices = [];
  for (let i = 0; i < puzzle.length; i++) indices.push(i);
  const order = shuffleArray(indices, rng);

  let removed = 0;
  for (const idx of order) {
    if (removed >= targetBlanks) break;
    const backup = puzzle[idx];
    puzzle[idx] = 0;
    if (countSolutions(puzzle, safeSize, 2) === 1) {
      removed++;
    } else {
      puzzle[idx] = backup;
    }
  }

  return {
    size: safeSize,
    difficulty: safeDifficulty,
    boxRows,
    boxCols,
    puzzle,
    solution
  };
}
