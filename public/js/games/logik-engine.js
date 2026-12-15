export const LOGIK_MODES = {
  start: {
    id: 'start',
    label: 'Štart',
    codeLength: 3,
    colorCount: 5,
    allowDuplicates: false,
    canToggleDuplicates: false,
    maxAttempts: 8
  },
  classic: {
    id: 'classic',
    label: 'Klasik',
    codeLength: 4,
    colorCount: 6,
    allowDuplicates: false,
    canToggleDuplicates: true,
    maxAttempts: 10
  },
  master: {
    id: 'master',
    label: 'Veľký Logik',
    codeLength: 5,
    colorCount: 8,
    allowDuplicates: true,
    canToggleDuplicates: true,
    maxAttempts: 12
  }
};

export function generateSecretCode(
  { codeLength = 4, colorCount = 6, allowDuplicates = false } = {},
  rng = Math.random
) {
  if (!allowDuplicates && codeLength > colorCount) {
    throw new Error('Cannot generate unique code longer than colorCount');
  }

  if (allowDuplicates) {
    const secret = [];
    for (let i = 0; i < codeLength; i++) {
      secret.push(Math.floor(rng() * colorCount));
    }
    return secret;
  }

  const pool = [];
  for (let i = 0; i < colorCount; i++) pool.push(i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, codeLength);
}

export function evaluateGuess(secret, guess) {
  if (!Array.isArray(secret) || !Array.isArray(guess) || secret.length !== guess.length) {
    throw new Error('Secret and guess must be arrays of equal length');
  }

  let exact = 0;
  const secretCounts = new Map();
  const guessCounts = new Map();

  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) {
      exact++;
    } else {
      secretCounts.set(secret[i], (secretCounts.get(secret[i]) || 0) + 1);
      guessCounts.set(guess[i], (guessCounts.get(guess[i]) || 0) + 1);
    }
  }

  let misplaced = 0;
  for (const [color, gCount] of guessCounts.entries()) {
    const sCount = secretCounts.get(color) || 0;
    misplaced += Math.min(sCount, gCount);
  }

  return { exact, misplaced };
}

export function isValidCode(code, { codeLength, colorCount, allowDuplicates }) {
  if (!Array.isArray(code) || code.length !== codeLength) return false;
  const seen = new Set();
  for (const val of code) {
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val >= colorCount) {
      return false;
    }
    if (!allowDuplicates && seen.has(val)) return false;
    seen.add(val);
  }
  return true;
}

export function createLogikState({
  modeId = 'classic',
  allowDuplicates = null,
  playerMode = 1,
  rng = Math.random
} = {}) {
  const preset = LOGIK_MODES[modeId] || LOGIK_MODES.classic;
  const duplicates = preset.canToggleDuplicates && typeof allowDuplicates === 'boolean'
    ? allowDuplicates
    : preset.allowDuplicates;
  const safePlayerMode = playerMode === 2 ? 2 : 1;

  const secret = safePlayerMode === 1
    ? generateSecretCode({
        codeLength: preset.codeLength,
        colorCount: preset.colorCount,
        allowDuplicates: duplicates
      }, rng)
    : new Array(preset.codeLength).fill(null);

  return {
    modeId: preset.id,
    codeLength: preset.codeLength,
    colorCount: preset.colorCount,
    allowDuplicates: duplicates,
    maxAttempts: preset.maxAttempts,
    playerMode: safePlayerMode,
    phase: safePlayerMode === 2 ? 'setup' : 'playing',
    secret,
    attempts: [],
    currentGuess: new Array(preset.codeLength).fill(null),
    selectedSlot: null
  };
}

export function placeColorInRow(row, colorIndex, selectedSlot, allowDuplicates) {
  const next = row.slice();
  let targetSlot = selectedSlot;

  if (targetSlot === null || targetSlot < 0 || targetSlot >= next.length) {
    targetSlot = next.indexOf(null);
    if (targetSlot === -1) return { row: next, selectedSlot: null, placed: false };
  }

  if (!allowDuplicates) {
    const existingIdx = next.indexOf(colorIndex);
    if (existingIdx !== -1 && existingIdx !== targetSlot) {
      return { row: next, selectedSlot, placed: false, duplicateBlocked: true };
    }
  }

  next[targetSlot] = colorIndex;
  const nextEmpty = next.indexOf(null);
  return {
    row: next,
    selectedSlot: nextEmpty === -1 ? null : null,
    placed: true
  };
}

export function submitGuess(state) {
  if (state.phase !== 'playing') return state;
  if (state.currentGuess.some((c) => c === null)) return state;

  const { exact, misplaced } = evaluateGuess(state.secret, state.currentGuess);
  const attempts = [
    ...state.attempts,
    { guess: state.currentGuess.slice(), exact, misplaced }
  ];

  let phase = 'playing';
  if (exact === state.codeLength) {
    phase = 'won';
  } else if (attempts.length >= state.maxAttempts) {
    phase = 'lost';
  }

  return {
    ...state,
    attempts,
    currentGuess: new Array(state.codeLength).fill(null),
    selectedSlot: null,
    phase
  };
}
