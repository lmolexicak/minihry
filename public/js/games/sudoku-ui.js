import { SUDOKU_SYMBOLS, svgIcon } from '../icons-svg.js';
import { playHintChime, playMarimbaWin, playSoftClick, playWoodTap } from '../sound.js';
import { loadGameState, saveGameState } from '../storage.js';
import {
  findConflicts,
  generateSudoku,
  getBoxDimensions,
  isSolved
} from './sudoku-engine.js';

const STORAGE_ID = 'sudoku';

function createFreshSudokuState(size, difficulty, displayMode) {
  const generated = generateSudoku(size, difficulty);
  return {
    size: generated.size,
    difficulty: generated.difficulty,
    displayMode,
    puzzle: generated.puzzle,
    solution: generated.solution,
    board: generated.puzzle.slice(),
    selectedIndex: generated.puzzle.indexOf(0),
    history: [],
    completed: false
  };
}

function renderCellValue(val, displayMode) {
  if (!val) return '';
  if (displayMode === 'symbols') {
    const sym = SUDOKU_SYMBOLS[val - 1];
    if (!sym) return String(val);
    return `<span style="color:${sym.color};display:flex;align-items:center;justify-content:center;width:100%;height:100%;">${svgIcon(sym.icon)}</span>`;
  }
  return String(val);
}

export function mountSudoku(container, { onGameCompleted }) {
  const saved = loadGameState(STORAGE_ID);
  let state = saved && Array.isArray(saved.board) && Array.isArray(saved.puzzle) && Array.isArray(saved.solution)
    ? saved
    : createFreshSudokuState(4, 'easy', 'numbers');
  let completionNotified = Boolean(state.completed);
  let hintTargetIndex = -1;
  let mediumCheckActive = false;
  let mediumCheckMessage = '';

  function clearTransientFeedback() {
    hintTargetIndex = -1;
    mediumCheckActive = false;
    mediumCheckMessage = '';
  }

  function persist() {
    saveGameState(STORAGE_ID, state);
  }

  function startNewGame(size = state.size, difficulty = state.difficulty) {
    state = createFreshSudokuState(size, difficulty, state.displayMode);
    completionNotified = false;
    clearTransientFeedback();
    persist();
    render();
  }

  function countMissingInUnits(board, size, idx) {
    const { boxRows, boxCols } = getBoxDimensions(size);
    const row = Math.floor(idx / size);
    const col = idx % size;
    const startR = Math.floor(row / boxRows) * boxRows;
    const startC = Math.floor(col / boxCols) * boxCols;
    const missing = new Set();

    for (let c = 0; c < size; c++) {
      const i = row * size + c;
      if (board[i] === 0) missing.add(i);
    }
    for (let r = 0; r < size; r++) {
      const i = r * size + col;
      if (board[i] === 0) missing.add(i);
    }
    for (let r = startR; r < startR + boxRows; r++) {
      for (let c = startC; c < startC + boxCols; c++) {
        const i = r * size + c;
        if (board[i] === 0) missing.add(i);
      }
    }
    return missing.size;
  }

  function pickHintTarget() {
    const sel = state.selectedIndex;
    if (
      sel >= 0 &&
      state.puzzle[sel] === 0 &&
      (state.board[sel] === 0 || state.board[sel] !== state.solution[sel])
    ) {
      return sel;
    }

    let bestIdx = -1;
    let bestMissing = Infinity;
    for (let i = 0; i < state.board.length; i++) {
      if (state.puzzle[i] === 0 && state.board[i] === 0) {
        const missingCount = countMissingInUnits(state.board, state.size, i);
        if (missingCount < bestMissing) {
          bestMissing = missingCount;
          bestIdx = i;
        }
      }
    }
    if (bestIdx !== -1) return bestIdx;

    for (let i = 0; i < state.board.length; i++) {
      if (state.puzzle[i] === 0 && state.board[i] !== state.solution[i]) {
        return i;
      }
    }
    return -1;
  }

  function finalizeBoardUpdate(board, history, selectedIndex, isHintFill) {
    const completed = isSolved(board, state.size);
    const isFull = board.every((v) => v !== 0);

    state = {
      ...state,
      board,
      selectedIndex,
      history,
      completed
    };

    if (completed) {
      mediumCheckActive = false;
      mediumCheckMessage = '';
      playMarimbaWin();
      if (!completionNotified) {
        completionNotified = true;
        onGameCompleted();
      }
    } else if (state.difficulty === 'medium' && isFull) {
      const conflicts = findConflicts(board, state.size);
      if (conflicts.size > 0) {
        mediumCheckActive = true;
        mediumCheckMessage = 'Skús sa pozrieť na zvýraznené miesta — niekde sa symbol opakuje.';
      }
      playSoftClick();
    } else {
      if (isHintFill) {
        playHintChime();
      } else {
        playWoodTap();
      }
    }

    persist();
    render();
  }

  function setCellValue(idx, newValue) {
    if (state.completed) return;
    if (idx < 0 || idx >= state.board.length) return;
    if (state.puzzle[idx] !== 0) return;

    const prevValue = state.board[idx];
    if (prevValue === newValue) return;

    clearTransientFeedback();

    const board = state.board.slice();
    board[idx] = newValue;
    const history = [...state.history, { idx, prevValue }];

    finalizeBoardUpdate(board, history, state.selectedIndex, false);
  }

  function checkMediumBoard() {
    if (state.completed || state.difficulty !== 'medium') return;
    hintTargetIndex = -1;

    if (isSolved(state.board, state.size)) {
      state = { ...state, completed: true };
      mediumCheckActive = false;
      mediumCheckMessage = '';
      playMarimbaWin();
      if (!completionNotified) {
        completionNotified = true;
        onGameCompleted();
      }
      persist();
      render();
      return;
    }

    const conflicts = findConflicts(state.board, state.size);
    if (conflicts.size > 0) {
      mediumCheckActive = true;
      mediumCheckMessage = 'Skús sa pozrieť na zvýraznené miesta — niekde sa symbol opakuje.';
    } else {
      mediumCheckActive = false;
      mediumCheckMessage = 'Zatiaľ sa žiadny symbol neopakuje — pokračuj ďalej.';
    }
    playSoftClick();
    render();
  }

  function giveHint() {
    if (state.completed) return;

    const isConfirmStep =
      hintTargetIndex >= 0 &&
      state.puzzle[hintTargetIndex] === 0 &&
      (state.board[hintTargetIndex] === 0 ||
        state.board[hintTargetIndex] !== state.solution[hintTargetIndex]);

    if (!isConfirmStep) {
      const targetIdx = pickHintTarget();
      if (targetIdx === -1) return;

      mediumCheckActive = false;
      mediumCheckMessage = '';
      hintTargetIndex = targetIdx;
      state = { ...state, selectedIndex: targetIdx };
      playHintChime();
      persist();
      render();
      return;
    }

    const targetIdx = hintTargetIndex;
    const prevValue = state.board[targetIdx];
    const board = state.board.slice();
    board[targetIdx] = state.solution[targetIdx];
    const history = [...state.history, { idx: targetIdx, prevValue }];

    clearTransientFeedback();
    finalizeBoardUpdate(board, history, targetIdx, true);
  }

  function undo() {
    if (state.history.length === 0) return;
    const history = state.history.slice();
    const last = history.pop();
    const board = state.board.slice();
    board[last.idx] = last.prevValue;

    state = {
      ...state,
      board,
      selectedIndex: last.idx,
      history,
      completed: false
    };
    completionNotified = false;
    clearTransientFeedback();
    playSoftClick();
    persist();
    render();
  }

  function render() {
    const { boxRows, boxCols } = getBoxDimensions(state.size);
    const shouldShowConflicts = state.difficulty === 'easy' || mediumCheckActive;
    const conflicts = shouldShowConflicts ? findConflicts(state.board, state.size) : new Set();

    const selRow = state.selectedIndex >= 0 ? Math.floor(state.selectedIndex / state.size) : -1;
    const selCol = state.selectedIndex >= 0 ? state.selectedIndex % state.size : -1;
    const selBoxR = selRow >= 0 ? Math.floor(selRow / boxRows) : -1;
    const selBoxC = selCol >= 0 ? Math.floor(selCol / boxCols) : -1;

    const remaining = state.board.filter((v) => v === 0).length;

    let statusClass = '';
    let statusText = `Zostáva doplniť: ${remaining}`;
    if (state.completed) {
      statusClass = 'win';
      statusText = 'Výborne! Celé Sudoku je správne vyriešené.';
    } else if (hintTargetIndex >= 0) {
      statusText = 'Pozri sa na toto políčko — čo sem chýba?';
    } else if (state.difficulty === 'easy' && conflicts.size > 0) {
      statusText = 'V jednom riadku, stĺpci alebo bloku sa opakuje rovnaký znak.';
    } else if (state.difficulty === 'medium' && mediumCheckMessage) {
      statusText = mediumCheckMessage;
    }

    const cellsHtml = state.board.map((val, idx) => {
      const r = Math.floor(idx / state.size);
      const c = idx % state.size;
      const isGiven = state.puzzle[idx] !== 0;
      const isSelected = idx === state.selectedIndex;
      const isHintFocus = idx === hintTargetIndex;
      const sameBox = selRow >= 0 && Math.floor(r / boxRows) === selBoxR && Math.floor(c / boxCols) === selBoxC;
      const isRelated = selRow >= 0 && (r === selRow || c === selCol || sameBox);

      const classes = ['sudoku-cell'];
      if (isGiven) classes.push('given');
      if (isRelated) classes.push('related');
      if (isSelected) classes.push('selected');
      if (isHintFocus) classes.push('hint-focus');
      if (conflicts.has(idx)) classes.push('conflict');
      if ((c + 1) % boxCols === 0 && c < state.size - 1) classes.push('box-right');
      if ((r + 1) % boxRows === 0 && r < state.size - 1) classes.push('box-bottom');

      return `
        <button
          type="button"
          class="${classes.join(' ')}"
          data-scell="${idx}"
          aria-label="Riadok ${r + 1}, stĺpec ${c + 1}"
        >
          ${renderCellValue(val, state.displayMode)}
        </button>
      `;
    }).join('');

    const padHtml = Array.from({ length: state.size }, (_, i) => {
      const val = i + 1;
      const sym = SUDOKU_SYMBOLS[i];
      const inner = state.displayMode === 'symbols'
        ? `<span style="color:${sym.color};display:inline-flex;">${svgIcon(sym.icon)}</span>`
        : String(val);
      const label = state.displayMode === 'symbols' ? sym.name : `Číslo ${val}`;
      return `
        <button type="button" class="sudoku-key" data-sval="${val}" aria-label="${label}" ${state.completed ? 'disabled' : ''}>
          ${inner}
        </button>
      `;
    }).join('');

    const canErase = !state.completed &&
      state.selectedIndex >= 0 &&
      state.puzzle[state.selectedIndex] === 0 &&
      state.board[state.selectedIndex] !== 0;

    const checkBtnHtml = state.difficulty === 'medium'
      ? `
        <button type="button" class="btn btn-secondary btn-sm" id="sudoku-check" ${state.completed ? 'disabled' : ''}>
          ${svgIcon('check')}
          <span>Skontrolovať</span>
        </button>
      `
      : '';

    container.innerHTML = `
      <section class="panel">
        <div class="controls-grid">
          <div class="pill-group" role="group" aria-label="Veľkosť Sudoku">
            <button type="button" class="pill-btn ${state.size === 4 ? 'active' : ''}" data-ssize="4">4×4</button>
            <button type="button" class="pill-btn ${state.size === 6 ? 'active' : ''}" data-ssize="6">6×6</button>
          </div>
          <div class="pill-group" role="group" aria-label="Obtiažnosť">
            <button type="button" class="pill-btn ${state.difficulty === 'easy' ? 'active' : ''}" data-sdiff="easy">Ľahké</button>
            <button type="button" class="pill-btn ${state.difficulty === 'medium' ? 'active' : ''}" data-sdiff="medium">Stredné</button>
          </div>
          <div class="pill-group" role="group" aria-label="Zobrazenie">
            <button type="button" class="pill-btn ${state.displayMode === 'numbers' ? 'active' : ''}" data-sview="numbers">Čísla</button>
            <button type="button" class="pill-btn ${state.displayMode === 'symbols' ? 'active' : ''}" data-sview="symbols">Obrázky</button>
          </div>
        </div>
      </section>

      <div class="status-banner ${statusClass}">
        <span>${statusText}</span>
      </div>

      <div class="sudoku-board-wrap">
        <div class="sudoku-grid size-${state.size}" role="grid" aria-label="Mini Sudoku ${state.size} krát ${state.size}">
          ${cellsHtml}
        </div>
      </div>

      <div class="sudoku-pad size-${state.size}" role="group" aria-label="Výber hodnoty">
        ${padHtml}
      </div>

      <div class="action-bar">
        <button type="button" class="btn btn-secondary btn-sm" id="sudoku-undo" ${state.history.length > 0 ? '' : 'disabled'}>
          ${svgIcon('undo')}
          <span>Späť</span>
        </button>
        <button type="button" class="btn btn-secondary btn-sm" id="sudoku-erase" ${canErase ? '' : 'disabled'}>
          ${svgIcon('erase')}
          <span>Vymazať</span>
        </button>
        ${checkBtnHtml}
        <button type="button" class="btn btn-secondary btn-sm" id="sudoku-hint" ${state.completed ? 'disabled' : ''}>
          ${svgIcon('hint')}
          <span>Nápoveda</span>
        </button>
        <button type="button" class="btn btn-primary btn-sm" id="sudoku-new">
          ${svgIcon('refresh')}
          <span>Nová hra</span>
        </button>
      </div>
    `;

    container.querySelectorAll('[data-ssize]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame(Number(btn.dataset.ssize), state.difficulty);
      });
    });

    container.querySelectorAll('[data-sdiff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame(state.size, btn.dataset.sdiff);
      });
    });

    container.querySelectorAll('[data-sview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        state = { ...state, displayMode: btn.dataset.sview };
        persist();
        render();
      });
    });

    container.querySelectorAll('[data-scell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearTransientFeedback();
        state = { ...state, selectedIndex: Number(btn.dataset.scell) };
        render();
      });
    });

    container.querySelectorAll('[data-sval]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.selectedIndex < 0) return;
        setCellValue(state.selectedIndex, Number(btn.dataset.sval));
      });
    });

    document.getElementById('sudoku-undo')?.addEventListener('click', undo);

    document.getElementById('sudoku-erase')?.addEventListener('click', () => {
      if (state.selectedIndex >= 0) {
        setCellValue(state.selectedIndex, 0);
      }
    });

    document.getElementById('sudoku-check')?.addEventListener('click', checkMediumBoard);

    document.getElementById('sudoku-hint')?.addEventListener('click', giveHint);

    document.getElementById('sudoku-new')?.addEventListener('click', () => {
      playSoftClick();
      startNewGame(state.size, state.difficulty);
    });
  }

  render();

  return () => {};
}
