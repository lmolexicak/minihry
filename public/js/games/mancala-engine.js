/**
 * Mankala (Kalah) — čistý herný engine bez DOM závislostí.
 *
 * Rozloženie poľa `pits` (14 prvkov):
 * - 0..5:  jamky hráča 1 (spodný riadok / pravý stĺpec)
 * - 6:     domček hráča 1
 * - 7..12: jamky hráča 2 (horný riadok / ľavý stĺpec)
 * - 13:    domček hráča 2
 */

export const PITS_PER_SIDE = 6;
export const INITIAL_STONES = 4;
export const TOTAL_SLOTS = 14;
export const P1_STORE = 6;
export const P2_STORE = 13;

export function getStoreIndex(player) {
  return player === 1 ? P1_STORE : P2_STORE;
}

export function getOpponentStoreIndex(player) {
  return player === 1 ? P2_STORE : P1_STORE;
}

export function getOpponent(player) {
  return player === 1 ? 2 : 1;
}

export function isOwnPit(player, index) {
  if (!Number.isInteger(index)) return false;
  return player === 1
    ? index >= 0 && index < P1_STORE
    : index > P1_STORE && index < P2_STORE;
}

export function getOppositePit(index) {
  if (index === P1_STORE || index === P2_STORE) return -1;
  return 12 - index;
}

export function createInitialPits() {
  const pits = new Array(TOTAL_SLOTS).fill(INITIAL_STONES);
  pits[P1_STORE] = 0;
  pits[P2_STORE] = 0;
  return pits;
}

export function createMancalaState({
  playerCount = 1,
  botDifficulty = 'easy'
} = {}) {
  const safePlayers = playerCount === 2 ? 2 : 1;
  const safeDiff = botDifficulty === 'hard' ? 'hard' : 'easy';

  return {
    playerCount: safePlayers,
    botDifficulty: safeDiff,
    pits: createInitialPits(),
    currentPlayer: 1,
    winner: null,
    lastMove: null
  };
}

export function getLegalMoves(state, player = state.currentPlayer) {
  if (state.winner) return [];
  return getLegalMovesForPits(state.pits, player);
}

function getLegalMovesForPits(pits, player) {
  const start = player === 1 ? 0 : 7;
  const end = start + PITS_PER_SIDE;
  const moves = [];
  for (let i = start; i < end; i++) {
    if (pits[i] > 0) moves.push(i);
  }
  return moves;
}

function sumSide(pits, player) {
  const start = player === 1 ? 0 : 7;
  let sum = 0;
  for (let i = start; i < start + PITS_PER_SIDE; i++) {
    sum += pits[i];
  }
  return sum;
}

function sweepRemaining(pits) {
  let p1Rem = 0;
  for (let i = 0; i < P1_STORE; i++) {
    p1Rem += pits[i];
    pits[i] = 0;
  }
  pits[P1_STORE] += p1Rem;

  let p2Rem = 0;
  for (let i = 7; i < P2_STORE; i++) {
    p2Rem += pits[i];
    pits[i] = 0;
  }
  pits[P2_STORE] += p2Rem;
}

/**
 * Aplikuje ťah z vybranej jamky a vráti nový stav vrátane krokov rozosievania pre animáciu.
 * Ak je ťah neplatný, vráti pôvodný stav.
 */
export function applyMove(state, pitIndex) {
  if (state.winner) return state;
  const player = state.currentPlayer;
  if (!isOwnPit(player, pitIndex) || state.pits[pitIndex] <= 0) {
    return state;
  }

  const pits = state.pits.slice();
  const ownStore = getStoreIndex(player);
  const oppStore = getOpponentStoreIndex(player);

  let stones = pits[pitIndex];
  pits[pitIndex] = 0;

  const steps = [];
  let cursor = pitIndex;
  while (stones > 0) {
    cursor = (cursor + 1) % TOTAL_SLOTS;
    if (cursor === oppStore) continue;
    pits[cursor]++;
    stones--;
    steps.push(cursor);
  }

  const lastPit = cursor;
  let extraTurn = lastPit === ownStore;
  let captured = 0;
  let capturedFrom = -1;
  let captureLandingPit = -1;

  if (!extraTurn && isOwnPit(player, lastPit) && pits[lastPit] === 1) {
    const oppPit = getOppositePit(lastPit);
    if (oppPit >= 0 && pits[oppPit] > 0) {
      captured = pits[oppPit] + 1;
      capturedFrom = oppPit;
      captureLandingPit = lastPit;
      pits[ownStore] += captured;
      pits[lastPit] = 0;
      pits[oppPit] = 0;
    }
  }

  const p1Empty = sumSide(pits, 1) === 0;
  const p2Empty = sumSide(pits, 2) === 0;
  let endedByEmptySide = false;
  let winner = null;

  if (p1Empty || p2Empty) {
    endedByEmptySide = true;
    sweepRemaining(pits);
    extraTurn = false;
    if (pits[P1_STORE] > pits[P2_STORE]) winner = 1;
    else if (pits[P2_STORE] > pits[P1_STORE]) winner = 2;
    else winner = 'draw';
  }

  const nextPlayer = winner
    ? player
    : (extraTurn ? player : getOpponent(player));

  return {
    ...state,
    pits,
    currentPlayer: nextPlayer,
    winner,
    lastMove: {
      player,
      pit: pitIndex,
      steps,
      extraTurn,
      captured,
      capturedFrom,
      captureLandingPit,
      endedByEmptySide
    }
  };
}

/**
 * Rýchla simulácia ťahu nad čistým 14-prvkovým poľom pre Minimax.
 */
function simulateFast(pits, player, pitIndex) {
  const next = pits.slice();
  const ownStore = player === 1 ? P1_STORE : P2_STORE;
  const oppStore = player === 1 ? P2_STORE : P1_STORE;

  let stones = next[pitIndex];
  next[pitIndex] = 0;

  let cursor = pitIndex;
  while (stones > 0) {
    cursor = (cursor + 1) % TOTAL_SLOTS;
    if (cursor === oppStore) continue;
    next[cursor]++;
    stones--;
  }

  let extraTurn = cursor === ownStore;
  if (!extraTurn && isOwnPit(player, cursor) && next[cursor] === 1) {
    const oppPit = 12 - cursor;
    if (next[oppPit] > 0) {
      next[ownStore] += next[oppPit] + 1;
      next[cursor] = 0;
      next[oppPit] = 0;
    }
  }

  const p1Empty = sumSide(next, 1) === 0;
  const p2Empty = sumSide(next, 2) === 0;
  let isOver = false;

  if (p1Empty || p2Empty) {
    sweepRemaining(next);
    isOver = true;
    extraTurn = false;
  }

  const nextPlayer = isOver ? player : (extraTurn ? player : (player === 1 ? 2 : 1));
  return { pits: next, nextPlayer, extraTurn, isOver };
}

function evaluatePits(pits, botPlayer, isOver, extraTurnBonus) {
  const botStore = botPlayer === 1 ? P1_STORE : P2_STORE;
  const oppStore = botPlayer === 1 ? P2_STORE : P1_STORE;
  const diff = pits[botStore] - pits[oppStore];

  if (isOver) {
    if (diff > 0) return 1000 + diff;
    if (diff < 0) return -1000 + diff;
    return 0;
  }

  return diff + extraTurnBonus;
}

function minimax(pits, currentPlayer, botPlayer, depth, alpha, beta, isOver, extraTurnBonus) {
  if (depth === 0 || isOver) {
    return evaluatePits(pits, botPlayer, isOver, extraTurnBonus);
  }

  const moves = getLegalMovesForPits(pits, currentPlayer);
  if (moves.length === 0) {
    return evaluatePits(pits, botPlayer, true, 0);
  }

  // Poradie ťahov od jamky najbližšie k domčeku zlepšuje alfa-beta orezávanie
  moves.reverse();

  const maximizing = currentPlayer === botPlayer;

  if (maximizing) {
    let best = -Infinity;
    for (const pit of moves) {
      const sim = simulateFast(pits, currentPlayer, pit);
      const bonus = sim.extraTurn ? 0.5 : 0;
      const val = minimax(
        sim.pits,
        sim.nextPlayer,
        botPlayer,
        depth - 1,
        alpha,
        beta,
        sim.isOver,
        bonus
      );
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const pit of moves) {
    const sim = simulateFast(pits, currentPlayer, pit);
    const bonus = sim.extraTurn ? -0.5 : 0;
    const val = minimax(
      sim.pits,
      sim.nextPlayer,
      botPlayer,
      depth - 1,
      alpha,
      beta,
      sim.isOver,
      bonus
    );
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

/**
 * Výber ťahu bota pomocou Minimaxu s alfa-beta orezávaním:
 * - Ľahký: hĺbka 2 + občasný (25 %) náhodný legálny ťah pre ľudskejší pocit.
 * - Ťažký: hĺbka 5.
 */
export function chooseBotMove(state, difficulty = state.botDifficulty, rng = Math.random) {
  if (state.winner) return null;
  const botPlayer = state.currentPlayer;
  const moves = getLegalMovesForPits(state.pits, botPlayer);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  if (difficulty !== 'hard' && rng() < 0.25) {
    return moves[Math.floor(rng() * moves.length)];
  }

  const depth = difficulty === 'hard' ? 5 : 2;
  const ordered = moves.slice().reverse();

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const pit of ordered) {
    const sim = simulateFast(state.pits, botPlayer, pit);
    const bonus = sim.extraTurn ? 0.5 : 0;
    const score = minimax(
      sim.pits,
      sim.nextPlayer,
      botPlayer,
      depth - 1,
      -Infinity,
      Infinity,
      sim.isOver,
      bonus
    );
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [pit];
    } else if (score === bestScore) {
      bestMoves.push(pit);
    }
  }

  return bestMoves[Math.floor(rng() * bestMoves.length)];
}
