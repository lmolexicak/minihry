export const BOT_DIFFICULTIES = ['turtle', 'fox', 'owl'];

export function getDefaultWinLength(size, playerCount) {
  if (size === 3) return 3;
  if (size === 5) return playerCount === 3 ? 3 : 4;
  if (size === 7) return 4;
  return 3;
}

export function getAllowedWinLengths(size) {
  if (size === 3) return [3];
  if (size === 5) return [3, 4];
  if (size === 7) return [3, 4, 5];
  return [3];
}

export function getParticipantCount(playerCount) {
  return playerCount === 1 ? 2 : playerCount;
}

export function createTicTacToeState({
  size = 3,
  playerCount = 1,
  winLength = null,
  botDifficulty = 'fox',
  startingPlayer = 1
} = {}) {
  const safeSize = [3, 5, 7].includes(size) ? size : 3;
  const safePlayers = safeSize === 3 && playerCount === 3 ? 2 : ([1, 2, 3].includes(playerCount) ? playerCount : 1);
  const allowed = getAllowedWinLengths(safeSize);
  const defaultWin = getDefaultWinLength(safeSize, safePlayers);
  const safeWinLength = allowed.includes(winLength) ? winLength : defaultWin;
  const participants = getParticipantCount(safePlayers);
  const safeStart = startingPlayer >= 1 && startingPlayer <= participants ? startingPlayer : 1;

  return {
    size: safeSize,
    playerCount: safePlayers,
    winLength: safeWinLength,
    botDifficulty: BOT_DIFFICULTIES.includes(botDifficulty) ? botDifficulty : 'fox',
    board: new Array(safeSize * safeSize).fill(0),
    currentPlayer: safeStart,
    startingPlayer: safeStart,
    history: [],
    winner: 0,
    winLine: null,
    isDraw: false
  };
}

export function checkWinner(board, size, winLength) {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1]
  ];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const player = board[r * size + c];
      if (!player) continue;

      for (const [dr, dc] of dirs) {
        const endR = r + dr * (winLength - 1);
        const endC = c + dc * (winLength - 1);
        if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;

        const line = [r * size + c];
        let matched = true;
        for (let step = 1; step < winLength; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          const idx = nr * size + nc;
          if (board[idx] !== player) {
            matched = false;
            break;
          }
          line.push(idx);
        }

        if (matched) {
          return { winner: player, winLine: line };
        }
      }
    }
  }

  return { winner: 0, winLine: null };
}

export function isBoardFull(board) {
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 0) return false;
  }
  return true;
}

export function makeMove(state, index) {
  if (state.winner || state.isDraw) return state;
  if (index < 0 || index >= state.board.length || state.board[index] !== 0) return state;

  const board = state.board.slice();
  const player = state.currentPlayer;
  board[index] = player;

  const { winner, winLine } = checkWinner(board, state.size, state.winLength);
  const isDraw = !winner && isBoardFull(board);
  const participants = getParticipantCount(state.playerCount);
  const nextPlayer = winner || isDraw ? player : (player % participants) + 1;

  return {
    ...state,
    board,
    currentPlayer: nextPlayer,
    history: [...state.history, { index, player }],
    winner,
    winLine,
    isDraw
  };
}

export function undoMove(state) {
  if (state.history.length === 0) return state;

  const history = state.history.slice();
  const board = state.board.slice();

  if (state.playerCount === 1) {
    // If bot started and only bot moved, nothing for human to undo
    if (history.length === 1 && history[0].player === 2) {
      return state;
    }
    const last = history.pop();
    board[last.index] = 0;
    let restoredPlayer = last.player;

    // In 1P mode, if the popped move was bot's move, also pop human's preceding move
    if (last.player === 2 && history.length > 0 && history[history.length - 1].player === 1) {
      const prev = history.pop();
      board[prev.index] = 0;
      restoredPlayer = prev.player;
    }

    return {
      ...state,
      board,
      currentPlayer: restoredPlayer,
      history,
      winner: 0,
      winLine: null,
      isDraw: false
    };
  }

  const last = history.pop();
  board[last.index] = 0;

  return {
    ...state,
    board,
    currentPlayer: last.player,
    history,
    winner: 0,
    winLine: null,
    isDraw: false
  };
}

function getEmptyIndices(board) {
  const empty = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 0) empty.push(i);
  }
  return empty;
}

function findImmediateWinningMoves(board, size, winLength, player) {
  const wins = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== 0) continue;
    board[i] = player;
    const { winner } = checkWinner(board, size, winLength);
    board[i] = 0;
    if (winner === player) wins.push(i);
  }
  return wins;
}

function findForkMoves(board, size, winLength, player, candidates) {
  const forks = [];
  for (const idx of candidates) {
    if (board[idx] !== 0) continue;
    board[idx] = player;
    let threatCount = 0;
    for (const next of candidates) {
      if (next === idx || board[next] !== 0) continue;
      board[next] = player;
      if (checkWinner(board, size, winLength).winner === player) {
        threatCount++;
      }
      board[next] = 0;
      if (threatCount >= 2) break;
    }
    board[idx] = 0;
    if (threatCount >= 2) forks.push(idx);
  }
  return forks;
}

function getCandidateMoves(board, size, radius = 2) {
  const occupied = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== 0) occupied.push(i);
  }
  if (occupied.length === 0) {
    const center = Math.floor(size / 2);
    return [center * size + center];
  }

  const set = new Set();
  for (const idx of occupied) {
    const r = Math.floor(idx / size);
    const c = idx % size;
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
          const nIdx = nr * size + nc;
          if (board[nIdx] === 0) set.add(nIdx);
        }
      }
    }
  }
  const list = Array.from(set);
  const center = (size - 1) / 2;
  list.sort((a, b) => {
    const da = Math.abs(Math.floor(a / size) - center) + Math.abs((a % size) - center);
    const db = Math.abs(Math.floor(b / size) - center) + Math.abs((b % size) - center);
    return da - db;
  });
  return list;
}

function evaluateBoardHeuristic(board, size, winLength, botPlayer, humanPlayer) {
  let score = 0;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1]
  ];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of dirs) {
        const endR = r + dr * (winLength - 1);
        const endC = c + dc * (winLength - 1);
        if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;

        let botCount = 0;
        let humanCount = 0;
        for (let step = 0; step < winLength; step++) {
          const val = board[(r + dr * step) * size + (c + dc * step)];
          if (val === botPlayer) botCount++;
          else if (val === humanPlayer) humanCount++;
        }

        if (botCount > 0 && humanCount > 0) continue;
        if (botCount > 0) {
          score += Math.pow(10, botCount);
        } else if (humanCount > 0) {
          score -= Math.pow(10, humanCount) * 1.15;
        }
      }
    }
  }

  return score;
}

function minimax3x3(board, depth, isMaximizing, alpha, beta, botPlayer, humanPlayer) {
  const { winner } = checkWinner(board, 3, 3);
  if (winner === botPlayer) return 100 - depth;
  if (winner === humanPlayer) return depth - 100;
  if (isBoardFull(board)) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] !== 0) continue;
      board[i] = botPlayer;
      const val = minimax3x3(board, depth + 1, false, alpha, beta, botPlayer, humanPlayer);
      board[i] = 0;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== 0) continue;
    board[i] = humanPlayer;
    const val = minimax3x3(board, depth + 1, true, alpha, beta, botPlayer, humanPlayer);
    board[i] = 0;
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

function minimaxLarge(board, size, winLength, depth, isMaximizing, alpha, beta, botPlayer, humanPlayer) {
  const { winner } = checkWinner(board, size, winLength);
  if (winner === botPlayer) return 100000 + depth * 100;
  if (winner === humanPlayer) return -100000 - depth * 100;
  if (depth === 0 || isBoardFull(board)) {
    return evaluateBoardHeuristic(board, size, winLength, botPlayer, humanPlayer);
  }

  const candidates = getCandidateMoves(board, size, 1).slice(0, 12);
  if (candidates.length === 0) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (const idx of candidates) {
      board[idx] = botPlayer;
      const val = minimaxLarge(board, size, winLength, depth - 1, false, alpha, beta, botPlayer, humanPlayer);
      board[idx] = 0;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const idx of candidates) {
    board[idx] = humanPlayer;
    const val = minimaxLarge(board, size, winLength, depth - 1, true, alpha, beta, botPlayer, humanPlayer);
    board[idx] = 0;
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

function pickRandom(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

export function chooseBotMove(
  boardInput,
  size,
  winLength,
  difficulty = 'fox',
  botPlayer = 2,
  humanPlayer = 1,
  rng = Math.random
) {
  const board = boardInput.slice();
  const empty = getEmptyIndices(board);
  if (empty.length === 0) return -1;

  const botWins = findImmediateWinningMoves(board, size, winLength, botPlayer);
  const humanWins = findImmediateWinningMoves(board, size, winLength, humanPlayer);

  if (difficulty === 'turtle') {
    if (botWins.length > 0 && rng() < 0.45) return pickRandom(botWins, rng);
    if (humanWins.length > 0 && rng() < 0.35) return pickRandom(humanWins, rng);
    const nearby = getCandidateMoves(board, size, 1);
    if (nearby.length > 0 && rng() < 0.6) return pickRandom(nearby, rng);
    return pickRandom(empty, rng);
  }

  if (botWins.length > 0) return botWins[0];
  if (humanWins.length > 0) return humanWins[0];

  if (difficulty === 'fox') {
    const candidates = getCandidateMoves(board, size, 1);
    if (candidates.length === 0) return pickRandom(empty, rng);
    let bestScore = -Infinity;
    let bestMoves = [];
    for (const idx of candidates) {
      board[idx] = botPlayer;
      const score = evaluateBoardHeuristic(board, size, winLength, botPlayer, humanPlayer);
      board[idx] = 0;
      if (score > bestScore + 1e-6) {
        bestScore = score;
        bestMoves = [idx];
      } else if (Math.abs(score - bestScore) <= 1e-6) {
        bestMoves.push(idx);
      }
    }
    if (bestMoves.length > 0 && rng() < 0.85) return pickRandom(bestMoves, rng);
    return pickRandom(candidates, rng);
  }

  // Owl (hard)
  if (size === 3 && winLength === 3) {
    if (empty.length === 9) return 4;
    let bestScore = -Infinity;
    let bestMoves = [];
    for (const idx of empty) {
      board[idx] = botPlayer;
      const score = minimax3x3(board, 0, false, -Infinity, Infinity, botPlayer, humanPlayer);
      board[idx] = 0;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [idx];
      } else if (score === bestScore) {
        bestMoves.push(idx);
      }
    }
    return bestMoves[0];
  }

  const candidates = getCandidateMoves(board, size, 2).slice(0, 14);
  if (candidates.length === 1) return candidates[0];

  // Look for immediate forks on 5x5 and 7x7
  const botForks = findForkMoves(board, size, winLength, botPlayer, candidates);
  if (botForks.length > 0) return botForks[0];

  const humanForks = findForkMoves(board, size, winLength, humanPlayer, candidates);
  if (humanForks.length > 0) return humanForks[0];

  const depth = size === 5 ? 3 : 2;
  let bestScore = -Infinity;
  let bestMove = candidates[0];
  for (const idx of candidates) {
    board[idx] = botPlayer;
    const score = minimaxLarge(board, size, winLength, depth - 1, false, -Infinity, Infinity, botPlayer, humanPlayer);
    board[idx] = 0;
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}
