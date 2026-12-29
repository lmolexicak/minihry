const SETTINGS_KEY = 'minihry_settings_v1';
const GAME_PREFIX = 'minihry_game_v1_';
const STATS_KEY = 'minihry_stats_v1';

const DEFAULT_SETTINGS = {
  theme: 'light',
  soundEnabled: true,
  eyeBreakEnabled: false,
  eyeBreakInterval: 5,
  gamesSinceBreak: 0
};

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function loadSettings() {
  try {
    const stored = safeParse(localStorage.getItem(SETTINGS_KEY), null);
    return { ...DEFAULT_SETTINGS, ...(stored || {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in private mode
  }
}

export function loadGameState(gameId) {
  try {
    return safeParse(localStorage.getItem(GAME_PREFIX + gameId), null);
  } catch {
    return null;
  }
}

export function saveGameState(gameId, state) {
  try {
    localStorage.setItem(GAME_PREFIX + gameId, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearGameState(gameId) {
  try {
    localStorage.removeItem(GAME_PREFIX + gameId);
  } catch {
    // Ignore
  }
}

export function loadStats() {
  try {
    return safeParse(localStorage.getItem(STATS_KEY), {
      tictactoe: 0,
      logik: 0,
      sudoku: 0,
      mlyn: 0,
      dots: 0
    });
  } catch {
    return { tictactoe: 0, logik: 0, sudoku: 0, mlyn: 0, dots: 0 };
  }
}

export function incrementGameStat(gameId) {
  const stats = loadStats();
  stats[gameId] = (stats[gameId] || 0) + 1;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore
  }
  return stats;
}

export function resetAllProgress() {
  ['tictactoe', 'logik', 'sudoku', 'mlyn', 'dots'].forEach((id) => clearGameState(id));
  try {
    localStorage.removeItem(STATS_KEY);
  } catch {
    // Ignore
  }
}
