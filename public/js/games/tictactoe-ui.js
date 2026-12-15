import { TTT_THEMES, svgIcon } from '../icons-svg.js';
import { playGentleFinish, playMarimbaWin, playSoftClick, playWoodTap } from '../sound.js';
import { loadGameState, saveGameState } from '../storage.js';
import {
  chooseBotMove,
  createTicTacToeState,
  getAllowedWinLengths,
  getDefaultWinLength,
  getParticipantCount,
  makeMove,
  undoMove
} from './tictactoe-engine.js';

const STORAGE_ID = 'tictactoe';

const BOT_LABELS = {
  turtle: 'Korytnačka',
  fox: 'Líška',
  owl: 'Sova'
};

export function mountTicTacToe(container, { onGameCompleted }) {
  const saved = loadGameState(STORAGE_ID);
  let theme = saved?.theme === 'classic' ? 'classic' : 'nature';
  let state = saved?.state && Array.isArray(saved.state.board)
    ? saved.state
    : createTicTacToeState({ size: 3, playerCount: 1, botDifficulty: 'fox' });
  let botTimer = null;
  let completionNotified = Boolean(state.winner || state.isDraw);

  function persist() {
    saveGameState(STORAGE_ID, { theme, state });
  }

  function clearBotTimer() {
    if (botTimer !== null) {
      clearTimeout(botTimer);
      botTimer = null;
    }
  }

  function getToken(player) {
    const list = TTT_THEMES[theme] || TTT_THEMES.nature;
    return list[player - 1] || list[0];
  }

  function getPlayerLabel(player) {
    if (state.playerCount === 1) {
      return player === 1 ? 'Ty' : BOT_LABELS[state.botDifficulty];
    }
    return `Hráč ${player}`;
  }

  function handleRoundFinishIfNeeded() {
    if ((state.winner || state.isDraw) && !completionNotified) {
      completionNotified = true;
      if (state.winner) {
        playMarimbaWin();
      } else {
        playGentleFinish();
      }
      onGameCompleted();
    }
  }

  function scheduleBotIfNeeded() {
    clearBotTimer();
    if (state.playerCount !== 1 || state.winner || state.isDraw) return;
    if (state.currentPlayer !== 2) return;

    botTimer = setTimeout(() => {
      botTimer = null;
      const moveIdx = chooseBotMove(
        state.board,
        state.size,
        state.winLength,
        state.botDifficulty,
        2,
        1
      );
      if (moveIdx !== -1) {
        state = makeMove(state, moveIdx);
        playWoodTap();
        persist();
        render();
        handleRoundFinishIfNeeded();
      }
    }, 280);
  }

  function startNewGame(overrides = {}) {
    clearBotTimer();
    const nextSize = overrides.size ?? state.size;
    let nextPlayers = overrides.playerCount ?? state.playerCount;
    if (nextSize === 3 && nextPlayers === 3) nextPlayers = 2;

    const nextWin = overrides.winLength !== undefined
      ? overrides.winLength
      : getDefaultWinLength(nextSize, nextPlayers);

    const nextBot = overrides.botDifficulty ?? state.botDifficulty;
    const nextStart = overrides.startingPlayer ?? 1;

    state = createTicTacToeState({
      size: nextSize,
      playerCount: nextPlayers,
      winLength: nextWin,
      botDifficulty: nextBot,
      startingPlayer: nextStart
    });
    completionNotified = false;
    persist();
    render();
    scheduleBotIfNeeded();
  }

  function playAgainSwapStarter() {
    const participants = getParticipantCount(state.playerCount);
    const nextStarter = (state.startingPlayer % participants) + 1;
    startNewGame({
      size: state.size,
      playerCount: state.playerCount,
      winLength: state.winLength,
      botDifficulty: state.botDifficulty,
      startingPlayer: nextStarter
    });
  }

  function render() {
    const allowedWins = getAllowedWinLengths(state.size);
    const lastIdx = state.history.length > 0 ? state.history[state.history.length - 1].index : -1;
    const winSet = new Set(state.winLine || []);

    let statusClass = '';
    let statusText = '';
    let statusChipHtml = '';

    if (state.winner) {
      const tok = getToken(state.winner);
      statusClass = 'win';
      statusChipHtml = `<span class="status-chip" style="color:${tok.color}">${svgIcon(tok.icon)}</span>`;
      statusText = state.playerCount === 1 && state.winner === 1
        ? 'Výborne, vyhral si!'
        : `Vyhráva ${getPlayerLabel(state.winner)}!`;
    } else if (state.isDraw) {
      statusClass = 'soft-end';
      statusText = 'Pokojná remíza. Skúste ešte jednu hru!';
    } else {
      const tok = getToken(state.currentPlayer);
      statusChipHtml = `<span class="status-chip" style="color:${tok.color}">${svgIcon(tok.icon)}</span>`;
      statusText = state.playerCount === 1 && state.currentPlayer === 2
        ? `${BOT_LABELS[state.botDifficulty]} premýšľa…`
        : `Na ťahu: ${getPlayerLabel(state.currentPlayer)}`;
    }

    const botRowHtml = state.playerCount === 1
      ? `
        <div class="controls-grid">
          <span class="control-label">Súper:</span>
          <div class="pill-group" role="group" aria-label="Obtiažnosť bota">
            ${['turtle', 'fox', 'owl'].map((diff) => `
              <button type="button" class="pill-btn ${state.botDifficulty === diff ? 'active' : ''}" data-bot="${diff}">
                ${BOT_LABELS[diff]}
              </button>
            `).join('')}
          </div>
        </div>
      `
      : '';

    const winLengthRowHtml = allowedWins.length > 1
      ? `
        <div class="controls-grid">
          <span class="control-label">Na výhru:</span>
          <div class="pill-group" role="group" aria-label="Dĺžka výherného radu">
            ${allowedWins.map((len) => `
              <button type="button" class="pill-btn ${state.winLength === len ? 'active' : ''}" data-winlen="${len}">
                ${len} v rade
              </button>
            `).join('')}
          </div>
        </div>
      `
      : '';

    const cellsHtml = state.board.map((val, idx) => {
      const tok = val ? getToken(val) : null;
      const classes = ['ttt-cell'];
      if (winSet.has(idx)) classes.push('win-cell');
      else if (idx === lastIdx) classes.push('last-move');

      const disabled = Boolean(val || state.winner || state.isDraw || (state.playerCount === 1 && state.currentPlayer === 2));
      const inner = tok ? svgIcon(tok.icon) : '';
      const style = tok ? ` style="color:${tok.color}"` : '';
      return `
        <button type="button" class="${classes.join(' ')}" data-cell="${idx}" ${disabled ? 'disabled' : ''}${style} aria-label="Políčko ${idx + 1}">
          ${inner}
        </button>
      `;
    }).join('');

    const canUndo = state.history.length > 0 && !(state.playerCount === 1 && state.history.length === 1 && state.history[0].player === 2);

    container.innerHTML = `
      <section class="panel">
        <div class="controls-grid" style="margin-bottom:8px;">
          <div class="pill-group" role="group" aria-label="Veľkosť dosky">
            ${[3, 5, 7].map((sz) => `
              <button type="button" class="pill-btn ${state.size === sz ? 'active' : ''}" data-size="${sz}">
                ${sz}×${sz}
              </button>
            `).join('')}
          </div>
          <div class="pill-group" role="group" aria-label="Počet hráčov">
            ${[1, 2, 3].map((p) => `
              <button type="button" class="pill-btn ${state.playerCount === p ? 'active' : ''}" data-players="${p}" ${p === 3 && state.size === 3 ? 'disabled' : ''}>
                ${p === 1 ? '1 hráč' : `${p} hráči`}
              </button>
            `).join('')}
          </div>
          <div class="pill-group" role="group" aria-label="Tvary žetónov">
            <button type="button" class="pill-btn ${theme === 'nature' ? 'active' : ''}" data-theme="nature">Príroda</button>
            <button type="button" class="pill-btn ${theme === 'classic' ? 'active' : ''}" data-theme="classic">X / O</button>
          </div>
        </div>
        ${botRowHtml}
        ${winLengthRowHtml ? `<div style="margin-top:8px;">${winLengthRowHtml}</div>` : ''}
      </section>

      <div class="status-banner ${statusClass}">
        <span class="status-left">
          ${statusChipHtml}
          <span>${statusText}</span>
        </span>
        <span class="control-label">Cieľ: ${state.winLength}</span>
      </div>

      <div class="ttt-board-wrap">
        <div class="ttt-board size-${state.size}" style="--board-size:${state.size}" role="grid" aria-label="Hracia doska ${state.size} krát ${state.size}">
          ${cellsHtml}
        </div>
      </div>

      <div class="action-bar">
        <button type="button" class="btn btn-secondary" id="ttt-undo" ${canUndo ? '' : 'disabled'}>
          ${svgIcon('undo')}
          <span>Krok späť</span>
        </button>
        <button type="button" class="btn btn-primary" id="ttt-restart">
          ${svgIcon('refresh')}
          <span>Hrať znova</span>
        </button>
      </div>
    `;

    container.querySelectorAll('[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ size: Number(btn.dataset.size) });
      });
    });

    container.querySelectorAll('[data-players]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ playerCount: Number(btn.dataset.players) });
      });
    });

    container.querySelectorAll('[data-bot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ botDifficulty: btn.dataset.bot });
      });
    });

    container.querySelectorAll('[data-winlen]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ winLength: Number(btn.dataset.winlen) });
      });
    });

    container.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        theme = btn.dataset.theme;
        persist();
        render();
      });
    });

    container.querySelectorAll('[data-cell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cell);
        const next = makeMove(state, idx);
        if (next === state) return;
        state = next;
        playWoodTap();
        persist();
        render();
        handleRoundFinishIfNeeded();
        scheduleBotIfNeeded();
      });
    });

    document.getElementById('ttt-undo')?.addEventListener('click', () => {
      clearBotTimer();
      playSoftClick();
      state = undoMove(state);
      completionNotified = false;
      persist();
      render();
    });

    document.getElementById('ttt-restart')?.addEventListener('click', () => {
      playSoftClick();
      playAgainSwapStarter();
    });
  }

  render();
  scheduleBotIfNeeded();

  return () => {
    clearBotTimer();
  };
}
