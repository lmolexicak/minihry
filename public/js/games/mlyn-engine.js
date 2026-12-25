export const TOTAL_NODES = 24;
export const PIECES_PER_PLAYER = 9;

// 24 vertices on a 7x7 coordinate grid (0..6, 0..6)
// Outer square: 0,1,2,14,23,22,21,9
// Middle square: 3,4,5,13,20,19,18,10
// Inner square: 6,7,8,12,17,16,15,11
export const NODE_COORDS = [
  [0, 0], [3, 0], [6, 0],
  [1, 1], [3, 1], [5, 1],
  [2, 2], [3, 2], [4, 2],
  [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3],
  [2, 4], [3, 4], [4, 4],
  [1, 5], [3, 5], [5, 5],
  [0, 6], [3, 6], [6, 6]
];

// 16 winning mills (8 horizontal + 8 vertical)
export const MILLS = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [9, 10, 11],
  [12, 13, 14],
  [15, 16, 17],
  [18, 19, 20],
  [21, 22, 23],
  [0, 9, 21],
  [3, 10, 18],
  [6, 11, 15],
  [1, 4, 7],
  [16, 19, 22],
  [8, 12, 17],
  [5, 13, 20],
  [2, 14, 23]
];

// Symmetric adjacency list for all 24 vertices
export const ADJACENCY = [
  [1, 9],            // 0
  [0, 2, 4],         // 1
  [1, 14],           // 2
  [4, 10],           // 3
  [1, 3, 5, 7],      // 4
  [4, 13],           // 5
  [7, 11],           // 6
  [4, 6, 8],         // 7
  [7, 12],           // 8
  [0, 10, 21],       // 9
  [3, 9, 11, 18],    // 10
  [6, 10, 15],       // 11
  [8, 13, 17],       // 12
  [5, 12, 14, 20],   // 13
  [2, 13, 23],       // 14
  [11, 16],          // 15
  [15, 17, 19],      // 16
  [12, 16],          // 17
  [10, 19],          // 18
  [16, 18, 20, 22],  // 19
  [13, 19],          // 20
  [9, 22],           // 21
  [19, 21, 23],      // 22
  [14, 22]           // 23
];

// Precomputed mills containing each node
const MILLS_BY_NODE = Array.from({ length: TOTAL_NODES }, (_, idx) =>
  MILLS.filter((mill) => mill.includes(idx))
);

export function getOpponent(player) {
  return player === 1 ? 2 : 1;
}

export function countPieces(board, player) {
  let count = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === player) count++;
  }
  return count;
}

export function getMillsAt(board, index, player) {
  const mills = MILLS_BY_NODE[index];
  if (!mills) return [];
  const formed = [];
  for (let i = 0; i < mills.length; i++) {
    const m = mills[i];
    if (board[m[0]] === player && board[m[1]] === player && board[m[2]] === player) {
      formed.push(m);
    }
  }
  return formed;
}

export function isInMill(board, index, player) {
  return getMillsAt(board, index, player).length > 0;
}

/**
 * Returns opponent piece indices that can legally be removed.
 * Mill protection rule: pieces inside a closed mill cannot be removed
 * unless ALL of the opponent's pieces on the board are inside closed mills.
 */
export function getRemovablePieces(board, opponent) {
  const allOpp = [];
  const freeOpp = [];
  for (let i = 0; i < TOTAL_NODES; i++) {
    if (board[i] === opponent) {
      allOpp.push(i);
      if (!isInMill(board, i, opponent)) {
        freeOpp.push(i);
      }
    }
  }
  return freeOpp.length > 0 ? freeOpp : allOpp;
}

export function getPlayerPhase(state, player = state.currentPlayer) {
  if (state.inHand[player] > 0) return 'placing';
  const onBoard = countPieces(state.board, player);
  if (state.allowFlying && onBoard === 3) return 'flying';
  return 'moving';
}

export function getValidDestinations(state, fromIndex) {
  if (state.winner || state.pendingCapture) return [];
  const player = state.currentPlayer;
  if (state.board[fromIndex] !== player) return [];
  const phase = getPlayerPhase(state, player);
  if (phase === 'placing') return [];

  if (phase === 'flying') {
    const targets = [];
    for (let i = 0; i < TOTAL_NODES; i++) {
      if (state.board[i] === 0) targets.push(i);
    }
    return targets;
  }

  return ADJACENCY[fromIndex].filter((n) => state.board[n] === 0);
}

export function hasAnyLegalMove(state, player = state.currentPlayer) {
  if (state.inHand[player] > 0) {
    for (let i = 0; i < TOTAL_NODES; i++) {
      if (state.board[i] === 0) return true;
    }
    return false;
  }

  const onBoard = countPieces(state.board, player);
  if (onBoard < 3) return false;

  if (state.allowFlying && onBoard === 3) {
    for (let i = 0; i < TOTAL_NODES; i++) {
      if (state.board[i] === 0) return true;
    }
    return false;
  }

  for (let i = 0; i < TOTAL_NODES; i++) {
    if (state.board[i] !== player) continue;
    const neighbors = ADJACENCY[i];
    for (let j = 0; j < neighbors.length; j++) {
      if (state.board[neighbors[j]] === 0) return true;
    }
  }
  return false;
}

export function getLegalMoves(state) {
  if (state.winner) return [];
  const player = state.currentPlayer;

  if (state.pendingCapture) {
    const removable = getRemovablePieces(state.board, getOpponent(player));
    return removable.map((to) => ({ type: 'capture', to }));
  }

  const phase = getPlayerPhase(state, player);
  const moves = [];

  if (phase === 'placing') {
    for (let i = 0; i < TOTAL_NODES; i++) {
      if (state.board[i] === 0) moves.push({ type: 'place', to: i });
    }
    return moves;
  }

  if (phase === 'flying') {
    const empties = [];
    const own = [];
    for (let i = 0; i < TOTAL_NODES; i++) {
      if (state.board[i] === 0) empties.push(i);
      else if (state.board[i] === player) own.push(i);
    }
    for (let i = 0; i < own.length; i++) {
      for (let j = 0; j < empties.length; j++) {
        moves.push({ type: 'move', from: own[i], to: empties[j] });
      }
    }
    return moves;
  }

  for (let i = 0; i < TOTAL_NODES; i++) {
    if (state.board[i] !== player) continue;
    const neighbors = ADJACENCY[i];
    for (let j = 0; j < neighbors.length; j++) {
      const to = neighbors[j];
      if (state.board[to] === 0) {
        moves.push({ type: 'move', from: i, to });
      }
    }
  }
  return moves;
}

export function createMlynState({
  playerCount = 1,
  botDifficulty = 'fox',
  humanPlayer = 1,
  allowFlying = true
} = {}) {
  return {
    board: new Array(TOTAL_NODES).fill(0),
    playerCount: playerCount === 2 ? 2 : 1,
    botDifficulty: ['turtle', 'fox', 'owl'].includes(botDifficulty) ? botDifficulty : 'fox',
    humanPlayer: humanPlayer === 2 ? 2 : 1,
    allowFlying: Boolean(allowFlying),
    currentPlayer: 1,
    inHand: { 1: PIECES_PER_PLAYER, 2: PIECES_PER_PLAYER },
    pendingCapture: false,
    lastMill: null,
    lastMove: null,
    winner: null,
    winReason: null,
    history: []
  };
}

function createSnapshot(state) {
  return {
    board: state.board.slice(),
    currentPlayer: state.currentPlayer,
    inHand: { 1: state.inHand[1], 2: state.inHand[2] },
    pendingCapture: state.pendingCapture,
    lastMill: state.lastMill ? state.lastMill.slice() : null,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    winner: state.winner,
    winReason: state.winReason
  };
}

function evaluateEndForNextPlayer(nextState, mover) {
  const opp = getOpponent(mover);
  if (nextState.inHand[opp] > 0) {
    return nextState;
  }
  const oppCount = countPieces(nextState.board, opp);
  if (oppCount < 3) {
    return {
      ...nextState,
      winner: mover,
      winReason: 'fewer_than_three'
    };
  }
  if (!hasAnyLegalMove(nextState, opp)) {
    return {
      ...nextState,
      winner: mover,
      winReason: 'blocked'
    };
  }
  return nextState;
}

export function applyMove(state, move, { recordHistory = true } = {}) {
  if (state.winner || !move) return state;
  const player = state.currentPlayer;
  const opp = getOpponent(player);

  if (move.type === 'capture') {
    if (!state.pendingCapture) return state;
    const removable = getRemovablePieces(state.board, opp);
    if (!removable.includes(move.to)) return state;

    const nextBoard = state.board.slice();
    nextBoard[move.to] = 0;

    let nextState = {
      ...state,
      board: nextBoard,
      currentPlayer: opp,
      pendingCapture: false,
      lastMill: null,
      lastMove: { type: 'capture', to: move.to, player },
      history: recordHistory ? [...state.history, createSnapshot(state)] : state.history
    };

    return evaluateEndForNextPlayer(nextState, player);
  }

  if (state.pendingCapture) return state;

  const phase = getPlayerPhase(state, player);
  const nextBoard = state.board.slice();
  const nextInHand = { 1: state.inHand[1], 2: state.inHand[2] };

  if (move.type === 'place') {
    if (phase !== 'placing') return state;
    if (move.to < 0 || move.to >= TOTAL_NODES || state.board[move.to] !== 0) return state;
    nextBoard[move.to] = player;
    nextInHand[player] -= 1;
  } else if (move.type === 'move') {
    if (phase === 'placing') return state;
    const { from, to } = move;
    if (from < 0 || from >= TOTAL_NODES || to < 0 || to >= TOTAL_NODES) return state;
    if (state.board[from] !== player || state.board[to] !== 0) return state;
    if (phase === 'moving' && !ADJACENCY[from].includes(to)) return state;
    nextBoard[from] = 0;
    nextBoard[to] = player;
  } else {
    return state;
  }

  const formedMills = getMillsAt(nextBoard, move.to, player);
  const canCapture = formedMills.length > 0 && getRemovablePieces(nextBoard, opp).length > 0;

  let nextState = {
    ...state,
    board: nextBoard,
    inHand: nextInHand,
    currentPlayer: canCapture ? player : opp,
    pendingCapture: canCapture,
    lastMill: canCapture ? Array.from(new Set(formedMills.flat())) : null,
    lastMove: move.type === 'move'
      ? { type: 'move', from: move.from, to: move.to, player }
      : { type: 'place', to: move.to, player },
    history: recordHistory ? [...state.history, createSnapshot(state)] : state.history
  };

  if (canCapture) {
    return nextState;
  }

  return evaluateEndForNextPlayer(nextState, player);
}

export function canUndo(state) {
  if (!state.history || state.history.length === 0) return false;
  if (state.playerCount === 1) {
    return state.history.some((snap) => snap.currentPlayer === state.humanPlayer);
  }
  return true;
}

export function undoMove(state) {
  if (!canUndo(state)) return state;

  let targetIdx = state.history.length - 1;
  if (state.playerCount === 1) {
    while (targetIdx >= 0 && state.history[targetIdx].currentPlayer !== state.humanPlayer) {
      targetIdx--;
    }
    if (targetIdx < 0) return state;
  }

  const snap = state.history[targetIdx];
  return {
    ...state,
    board: snap.board.slice(),
    currentPlayer: snap.currentPlayer,
    inHand: { 1: snap.inHand[1], 2: snap.inHand[2] },
    pendingCapture: snap.pendingCapture,
    lastMill: snap.lastMill ? snap.lastMill.slice() : null,
    lastMove: snap.lastMove ? { ...snap.lastMove } : null,
    winner: snap.winner,
    winReason: snap.winReason,
    history: state.history.slice(0, targetIdx)
  };
}

// ===========================
// AI BOT (Turtle / Fox / Owl)
// ===========================

function countTwoInMills(board, player) {
  let count = 0;
  for (let i = 0; i < MILLS.length; i++) {
    const [a, b, c] = MILLS[i];
    const pCount = (board[a] === player ? 1 : 0) + (board[b] === player ? 1 : 0) + (board[c] === player ? 1 : 0);
    const eCount = (board[a] === 0 ? 1 : 0) + (board[b] === 0 ? 1 : 0) + (board[c] === 0 ? 1 : 0);
    if (pCount === 2 && eCount === 1) count++;
  }
  return count;
}

function countClosedMills(board, player) {
  let count = 0;
  for (let i = 0; i < MILLS.length; i++) {
    const [a, b, c] = MILLS[i];
    if (board[a] === player && board[b] === player && board[c] === player) count++;
  }
  return count;
}

function countMobility(board, player) {
  let mobility = 0;
  for (let i = 0; i < TOTAL_NODES; i++) {
    if (board[i] !== player) continue;
    const neighbors = ADJACENCY[i];
    for (let j = 0; j < neighbors.length; j++) {
      if (board[neighbors[j]] === 0) mobility++;
    }
  }
  return mobility;
}

function countJunctionScore(board, player) {
  let score = 0;
  for (let i = 0; i < TOTAL_NODES; i++) {
    if (board[i] !== player) continue;
    const deg = ADJACENCY[i].length;
    if (deg === 4) score += 12;
    else if (deg === 3) score += 6;
  }
  return score;
}

function blocksOpponentTwo(board, index, opponent) {
  const mills = MILLS_BY_NODE[index];
  let blocked = 0;
  for (let i = 0; i < mills.length; i++) {
    const m = mills[i];
    let oppCount = 0;
    for (let j = 0; j < 3; j++) {
      if (m[j] !== index && board[m[j]] === opponent) oppCount++;
    }
    if (oppCount === 2) blocked++;
  }
  return blocked;
}

function pieceThreatScore(board, index, owner) {
  const mills = MILLS_BY_NODE[index];
  let score = ADJACENCY[index].length * 5;
  for (let i = 0; i < mills.length; i++) {
    const m = mills[i];
    let ownCount = 0;
    let emptyCount = 0;
    for (let j = 0; j < 3; j++) {
      if (board[m[j]] === owner) ownCount++;
      else if (board[m[j]] === 0) emptyCount++;
    }
    if (ownCount === 2 && emptyCount === 1) score += 45;
  }
  return score;
}

function evaluateState(state, botPlayer, depth = 0) {
  const opp = getOpponent(botPlayer);
  if (state.winner === botPlayer) return 100000 + depth * 100;
  if (state.winner === opp) return -100000 - depth * 100;

  const board = state.board;
  const botTotal = countPieces(board, botPlayer) + state.inHand[botPlayer];
  const oppTotal = countPieces(board, opp) + state.inHand[opp];

  let score = (botTotal - oppTotal) * 190;
  score += (countClosedMills(board, botPlayer) - countClosedMills(board, opp)) * 85;
  score += (countTwoInMills(board, botPlayer) - countTwoInMills(board, opp)) * 42;
  score += (countMobility(board, botPlayer) - countMobility(board, opp)) * 12;
  score += countJunctionScore(board, botPlayer) - countJunctionScore(board, opp);

  if (state.pendingCapture) {
    score += state.currentPlayer === botPlayer ? 210 : -210;
  }

  return score;
}

function orderMoves(state, moves) {
  const player = state.currentPlayer;
  const opp = getOpponent(player);
  const board = state.board;

  const scored = moves.map((move) => {
    let priority = 0;
    if (move.type === 'capture') {
      priority = pieceThreatScore(board, move.to, opp);
    } else {
      const prev = move.type === 'move' ? board[move.from] : 0;
      if (move.type === 'move') board[move.from] = 0;
      board[move.to] = player;

      if (getMillsAt(board, move.to, player).length > 0) {
        priority += 500;
      }

      board[move.to] = 0;
      if (move.type === 'move') board[move.from] = prev;

      priority += blocksOpponentTwo(board, move.to, opp) * 160;
      priority += ADJACENCY[move.to].length * 8;
    }
    return { move, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);
  return scored.map((item) => item.move);
}

function chooseTurtleMove(state, moves) {
  const player = state.currentPlayer;
  const opp = getOpponent(player);

  if (state.pendingCapture) {
    if (Math.random() < 0.65) {
      const ordered = orderMoves(state, moves);
      return ordered[0];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // Always take an obvious available mill
  for (let i = 0; i < moves.length; i++) {
    const next = applyMove(state, moves[i], { recordHistory: false });
    if (next.winner === player || next.pendingCapture) {
      return moves[i];
    }
  }

  // Otherwise play relaxed with occasional mistakes
  if (Math.random() < 0.35) {
    const ordered = orderMoves(state, moves);
    const pool = ordered.slice(0, Math.min(4, ordered.length));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  return moves[Math.floor(Math.random() * moves.length)];
}

function chooseFoxMove(state, moves) {
  const player = state.currentPlayer;
  const opp = getOpponent(player);

  if (state.pendingCapture) {
    const ordered = orderMoves(state, moves);
    return ordered[0];
  }

  let bestScore = -Infinity;
  let bestMoves = [];

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    let next = applyMove(state, move, { recordHistory: false });

    // If this move forms a mill, simulate best immediate capture
    if (next.pendingCapture) {
      const captures = orderMoves(next, getLegalMoves(next));
      if (captures.length > 0) {
        next = applyMove(next, captures[0], { recordHistory: false });
      }
    }

    let score = evaluateState(next, player, 1);
    score += blocksOpponentTwo(state.board, move.to, opp) * 65;
    if (next.lastMove?.type === 'capture') score += 90;
    score += (Math.random() * 14) - 7;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function chooseOwlMove(state, moves) {
  const botPlayer = state.currentPlayer;
  const orderedRoot = orderMoves(state, moves);

  // Instant win check
  for (let i = 0; i < orderedRoot.length; i++) {
    const next = applyMove(state, orderedRoot[i], { recordHistory: false });
    if (next.winner === botPlayer) return orderedRoot[i];
  }

  const startTime = Date.now();
  const timeBudgetMs = 135;
  const maxNodes = 16000;
  let nodes = 0;
  let timedOut = false;

  function alphabeta(nodeState, depth, alpha, beta) {
    nodes++;
    if ((nodes & 255) === 0 && (nodes >= maxNodes || Date.now() - startTime >= timeBudgetMs)) {
      timedOut = true;
    }

    if (nodeState.winner || depth <= 0 || timedOut) {
      return evaluateState(nodeState, botPlayer, depth);
    }

    let legal = getLegalMoves(nodeState);
    if (legal.length === 0) {
      return evaluateState(nodeState, botPlayer, depth);
    }

    legal = orderMoves(nodeState, legal);
    // Prune excessive branching during flying phase at deeper levels
    if (legal.length > 20 && depth <= 2) {
      legal = legal.slice(0, 20);
    }

    const maximizing = nodeState.currentPlayer === botPlayer;

    if (maximizing) {
      let value = -Infinity;
      for (let i = 0; i < legal.length; i++) {
        const next = applyMove(nodeState, legal[i], { recordHistory: false });
        const score = alphabeta(next, depth - 1, alpha, beta);
        if (score > value) value = score;
        if (value > alpha) alpha = value;
        if (alpha >= beta || timedOut) break;
      }
      return value;
    }

    let value = Infinity;
    for (let i = 0; i < legal.length; i++) {
      const next = applyMove(nodeState, legal[i], { recordHistory: false });
      const score = alphabeta(next, depth - 1, alpha, beta);
      if (score < value) value = score;
      if (value < beta) beta = value;
      if (alpha >= beta || timedOut) break;
    }
    return value;
  }

  const rootDepth = 3;
  let bestMove = orderedRoot[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  for (let i = 0; i < orderedRoot.length; i++) {
    const move = orderedRoot[i];
    const next = applyMove(state, move, { recordHistory: false });
    const nextDepth = next.pendingCapture ? rootDepth : rootDepth - 1;
    let score = alphabeta(next, nextDepth, alpha, beta);
    if (next.pendingCapture) score += 60;

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    if (bestScore > alpha) {
      alpha = bestScore;
    }
    if (timedOut) break;
  }

  return bestMove;
}

export function chooseBotMove(state, difficulty = state.botDifficulty) {
  const moves = getLegalMoves(state);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  if (difficulty === 'turtle') return chooseTurtleMove(state, moves);
  if (difficulty === 'owl') return chooseOwlMove(state, moves);
  return chooseFoxMove(state, moves);
}
