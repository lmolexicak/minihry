/**
 * Bodky a štvorčeky (Dots and Boxes) — čistý herný engine bez DOM závislostí.
 * Podporuje mriežky 4×4 (5×5 bodiek) a 6×6 (7×7 bodiek), režim 1P (ľahký/ťažký bot) a 2P.
 */

export const VALID_SIZES = [4, 6];

export function getHorizontalCount(size) {
  return (size + 1) * size;
}

export function getVerticalCount(size) {
  return size * (size + 1);
}

export function createDotsState({
  size = 4,
  playerCount = 1,
  botDifficulty = 'easy'
} = {}) {
  const safeSize = VALID_SIZES.includes(size) ? size : 4;
  const safePlayers = playerCount === 2 ? 2 : 1;
  const safeDiff = botDifficulty === 'hard' ? 'hard' : 'easy';

  return {
    size: safeSize,
    playerCount: safePlayers,
    botDifficulty: safeDiff,
    hEdges: new Array(getHorizontalCount(safeSize)).fill(0),
    vEdges: new Array(getVerticalCount(safeSize)).fill(0),
    boxes: new Array(safeSize * safeSize).fill(0),
    scores: { 1: 0, 2: 0 },
    currentPlayer: 1,
    winner: null,
    lastMove: null
  };
}

export function getOpponent(player) {
  return player === 1 ? 2 : 1;
}

/**
 * Vráti indexy štvorčekov susediacich s danou hranou.
 */
export function getAdjacentBoxes(size, edge) {
  const boxes = [];
  if (edge.type === 'h') {
    const r = Math.floor(edge.index / size);
    const c = edge.index % size;
    if (r > 0) boxes.push((r - 1) * size + c);
    if (r < size) boxes.push(r * size + c);
  } else {
    const stride = size + 1;
    const r = Math.floor(edge.index / stride);
    const c = edge.index % stride;
    if (c > 0) boxes.push(r * size + (c - 1));
    if (c < size) boxes.push(r * size + c);
  }
  return boxes;
}

/**
 * Vráti 4 hrany ohraničujúce štvorček boxIndex.
 */
export function getBoxEdges(size, boxIndex) {
  const r = Math.floor(boxIndex / size);
  const c = boxIndex % size;
  const vStride = size + 1;
  return [
    { type: 'h', index: r * size + c },
    { type: 'h', index: (r + 1) * size + c },
    { type: 'v', index: r * vStride + c },
    { type: 'v', index: r * vStride + c + 1 }
  ];
}

export function countBoxSides(hEdges, vEdges, size, boxIndex) {
  const r = Math.floor(boxIndex / size);
  const c = boxIndex % size;
  const vStride = size + 1;
  let count = 0;
  if (hEdges[r * size + c] !== 0) count++;
  if (hEdges[(r + 1) * size + c] !== 0) count++;
  if (vEdges[r * vStride + c] !== 0) count++;
  if (vEdges[r * vStride + c + 1] !== 0) count++;
  return count;
}

export function getAvailableEdges(state) {
  const moves = [];
  for (let i = 0; i < state.hEdges.length; i++) {
    if (state.hEdges[i] === 0) moves.push({ type: 'h', index: i });
  }
  for (let i = 0; i < state.vEdges.length; i++) {
    if (state.vEdges[i] === 0) moves.push({ type: 'v', index: i });
  }
  return moves;
}

export function isEdgeFree(state, edge) {
  if (!edge || (edge.type !== 'h' && edge.type !== 'v')) return false;
  const arr = edge.type === 'h' ? state.hEdges : state.vEdges;
  return Number.isInteger(edge.index) && edge.index >= 0 && edge.index < arr.length && arr[edge.index] === 0;
}

/**
 * Aplikuje ťah a vráti nový stav. Ak je ťah neplatný, vráti pôvodný stav.
 */
export function applyMove(state, edge) {
  if (state.winner || !isEdgeFree(state, edge)) return state;

  const player = state.currentPlayer;
  const hEdges = edge.type === 'h' ? state.hEdges.slice() : state.hEdges;
  const vEdges = edge.type === 'v' ? state.vEdges.slice() : state.vEdges;

  if (edge.type === 'h') {
    hEdges[edge.index] = player;
  } else {
    vEdges[edge.index] = player;
  }

  const adjBoxes = getAdjacentBoxes(state.size, edge);
  const closedBoxes = [];
  let boxes = state.boxes;

  for (const bIdx of adjBoxes) {
    if (boxes[bIdx] === 0 && countBoxSides(hEdges, vEdges, state.size, bIdx) === 4) {
      if (boxes === state.boxes) boxes = state.boxes.slice();
      boxes[bIdx] = player;
      closedBoxes.push(bIdx);
    }
  }

  const scores = {
    1: state.scores[1] + (player === 1 ? closedBoxes.length : 0),
    2: state.scores[2] + (player === 2 ? closedBoxes.length : 0)
  };

  const totalBoxes = state.size * state.size;
  let winner = null;
  if (scores[1] + scores[2] === totalBoxes) {
    if (scores[1] > scores[2]) winner = 1;
    else if (scores[2] > scores[1]) winner = 2;
    else winner = 'draw';
  }

  const nextPlayer = winner
    ? player
    : (closedBoxes.length > 0 ? player : getOpponent(player));

  return {
    ...state,
    hEdges,
    vEdges,
    boxes,
    scores,
    currentPlayer: nextPlayer,
    winner,
    lastMove: {
      type: edge.type,
      index: edge.index,
      player,
      closedBoxes
    }
  };
}

/**
 * Spočíta, koľko štvorčekov by súper získal v reťazi, ak zahráme danú hranu.
 */
function simulateChainGainAfterMove(state, edge) {
  const size = state.size;
  const hEdges = state.hEdges.slice();
  const vEdges = state.vEdges.slice();

  if (edge.type === 'h') hEdges[edge.index] = 1;
  else vEdges[edge.index] = 1;

  const totalBoxes = size * size;
  const boxSides = new Uint8Array(totalBoxes);
  const queue = [];

  for (let b = 0; b < totalBoxes; b++) {
    const sides = countBoxSides(hEdges, vEdges, size, b);
    boxSides[b] = sides;
    if (sides === 3) queue.push(b);
  }

  let captured = 0;
  let qHead = 0;

  while (qHead < queue.length) {
    const b = queue[qHead++];
    if (boxSides[b] !== 3) continue;

    // Nájdi jedinú voľnú hranu tohto štvorčeka
    const edges = getBoxEdges(size, b);
    let closingEdge = null;
    for (const e of edges) {
      const val = e.type === 'h' ? hEdges[e.index] : vEdges[e.index];
      if (val === 0) {
        closingEdge = e;
        break;
      }
    }
    if (!closingEdge) continue;

    if (closingEdge.type === 'h') hEdges[closingEdge.index] = 1;
    else vEdges[closingEdge.index] = 1;

    const affected = getAdjacentBoxes(size, closingEdge);
    for (const ab of affected) {
      boxSides[ab]++;
      if (boxSides[ab] === 4) {
        captured++;
      } else if (boxSides[ab] === 3) {
        queue.push(ab);
      }
    }
  }

  return captured;
}

function pickRandom(items, rng) {
  return items[Math.floor(rng() * items.length)];
}

/**
 * Výber ťahu bota:
 * - Ľahký: uzavrie dostupný štvorček (3 strany), inak vyberie náhodnú voľnú hranu.
 * - Ťažký:
 *   1. Uzavrie dostupný štvorček (preferuje ťah, ktorý uzavrie 2 naraz).
 *   2. Vyberie náhodnú bezpečnú hranu (nevytvorí 3. stranu žiadnemu štvorčeku).
 *   3. Ak bezpečná hrana neexistuje, vyberie hranu, ktorá otvorí najkratšiu reťaz.
 */
export function chooseBotMove(state, difficulty = state.botDifficulty, rng = Math.random) {
  if (state.winner) return null;
  const available = getAvailableEdges(state);
  if (available.length === 0) return null;

  const doubleClosing = [];
  const singleClosing = [];

  for (const edge of available) {
    const adj = getAdjacentBoxes(state.size, edge);
    let closes = 0;
    for (const b of adj) {
      if (countBoxSides(state.hEdges, state.vEdges, state.size, b) === 3) {
        closes++;
      }
    }
    if (closes === 2) doubleClosing.push(edge);
    else if (closes === 1) singleClosing.push(edge);
  }

  // Pravidlo 1: vždy uzavrie dostupný štvorček
  if (doubleClosing.length > 0) return pickRandom(doubleClosing, rng);
  if (singleClosing.length > 0) return pickRandom(singleClosing, rng);

  // Ľahký bot: inak náhodná voľná hrana
  if (difficulty !== 'hard') {
    return pickRandom(available, rng);
  }

  // Ťažký bot — Pravidlo 2: bezpečná hrana (žiaden susedný štvorček nemá 2 strany)
  const safeEdges = [];
  for (const edge of available) {
    const adj = getAdjacentBoxes(state.size, edge);
    let unsafe = false;
    for (const b of adj) {
      if (countBoxSides(state.hEdges, state.vEdges, state.size, b) === 2) {
        unsafe = true;
        break;
      }
    }
    if (!unsafe) safeEdges.push(edge);
  }

  if (safeEdges.length > 0) {
    return pickRandom(safeEdges, rng);
  }

  // Ťažký bot — Pravidlo 3: vyberie hranu s najkratšou otvorenou reťazou
  let minGain = Infinity;
  let bestEdges = [];

  for (const edge of available) {
    const gain = simulateChainGainAfterMove(state, edge);
    if (gain < minGain) {
      minGain = gain;
      bestEdges = [edge];
    } else if (gain === minGain) {
      bestEdges.push(edge);
    }
  }

  return pickRandom(bestEdges, rng);
}
