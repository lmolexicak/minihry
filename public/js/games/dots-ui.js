import { svgIcon } from '../icons-svg.js';
import { playGentleFinish, playHintChime, playMarimbaWin, playSoftClick, playWoodTap } from '../sound.js';
import { loadGameState, saveGameState } from '../storage.js';
import {
  VALID_SIZES,
  applyMove,
  chooseBotMove,
  createDotsState,
  getHorizontalCount,
  getVerticalCount
} from './dots-engine.js';

const STORAGE_ID = 'dots';
const BOT_DELAY_MS = 350;

const BOT_LABELS = {
  easy: 'Ľahký',
  hard: 'Ťažký'
};

function isValidSavedState(s) {
  if (!s || !VALID_SIZES.includes(s.size)) return false;
  return Boolean(
    Array.isArray(s.hEdges) &&
    s.hEdges.length === getHorizontalCount(s.size) &&
    Array.isArray(s.vEdges) &&
    s.vEdges.length === getVerticalCount(s.size) &&
    Array.isArray(s.boxes) &&
    s.boxes.length === s.size * s.size &&
    s.scores &&
    typeof s.scores[1] === 'number' &&
    typeof s.scores[2] === 'number'
  );
}

export function mountDots(container, { onGameCompleted }) {
  const saved = loadGameState(STORAGE_ID);
  let state = isValidSavedState(saved)
    ? saved
    : createDotsState({ size: 4, playerCount: 1, botDifficulty: 'easy' });

  let showRulesModal = false;
  let botTimer = null;
  let completionNotified = Boolean(state.winner);

  function persist() {
    saveGameState(STORAGE_ID, state);
  }

  function clearBotTimer() {
    if (botTimer !== null) {
      clearTimeout(botTimer);
      botTimer = null;
    }
  }

  function isBotTurn() {
    return state.playerCount === 1 && !state.winner && state.currentPlayer === 2;
  }

  function getPlayerName(player) {
    if (state.playerCount === 1) {
      return player === 1 ? 'Ty' : `Bot (${BOT_LABELS[state.botDifficulty]})`;
    }
    return `Hráč ${player}`;
  }

  function handleFinishIfNeeded() {
    if (state.winner && !completionNotified) {
      completionNotified = true;
      if (state.winner === 'draw') {
        playGentleFinish();
      } else {
        playMarimbaWin();
      }
      onGameCompleted();
    }
  }

  function executeMove(edge) {
    const next = applyMove(state, edge);
    if (next === state) return false;

    state = next;
    const closedCount = state.lastMove?.closedBoxes?.length || 0;

    if (!state.winner) {
      if (closedCount > 0) {
        playHintChime();
      } else {
        playWoodTap();
      }
    }

    persist();
    render();
    handleFinishIfNeeded();
    scheduleBotIfNeeded();
    return true;
  }

  function scheduleBotIfNeeded() {
    clearBotTimer();
    if (!isBotTurn()) return;

    botTimer = setTimeout(() => {
      botTimer = null;
      if (!isBotTurn()) return;
      const move = chooseBotMove(state, state.botDifficulty);
      if (!move) return;
      executeMove(move);
    }, BOT_DELAY_MS);
  }

  function startNewGame(overrides = {}) {
    clearBotTimer();
    state = createDotsState({
      size: overrides.size ?? state.size,
      playerCount: overrides.playerCount ?? state.playerCount,
      botDifficulty: overrides.botDifficulty ?? state.botDifficulty
    });
    completionNotified = false;
    persist();
    render();
    scheduleBotIfNeeded();
  }

  function handleEdgeClick(type, index) {
    if (state.winner || isBotTurn()) return;
    executeMove({ type, index });
  }

  function buildBoardSvg() {
    const size = state.size;
    const dotsPerSide = size + 1;
    const padding = size === 4 ? 28 : 24;
    const step = size === 4 ? 68 : 50;
    const viewSize = padding * 2 + size * step;
    const dotRadius = size === 4 ? 5.6 : 4.6;
    const lineStroke = size === 4 ? 5.5 : 4.6;
    const hitStroke = size === 4 ? 28 : 22;
    const hitInset = size === 4 ? 10 : 8;
    const boxInset = size === 4 ? 6 : 5;
    const boxRadius = size === 4 ? 8 : 6;

    const lastMove = state.lastMove;
    const lastBoxes = new Set(lastMove?.closedBoxes || []);
    const canInteract = !state.winner && !isBotTurn();

    const boxesHtml = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        const owner = state.boxes[idx];
        if (!owner) continue;
        const x = padding + c * step + boxInset;
        const y = padding + r * step + boxInset;
        const w = step - boxInset * 2;
        const isFresh = lastBoxes.has(idx);
        boxesHtml.push(
          `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="${boxRadius}" class="dots-box p${owner}${isFresh ? ' is-fresh' : ''}" />`
        );
      }
    }

    const guidesHtml = [];
    const linesHtml = [];
    const lastGlowHtml = [];
    const hitsHtml = [];

    // Vodorovné hrany
    for (let r = 0; r <= size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        const x1 = padding + c * step;
        const y1 = padding + r * step;
        const x2 = padding + (c + 1) * step;
        const y2 = y1;
        const owner = state.hEdges[idx];

        if (owner === 0) {
          guidesHtml.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dots-guide" />`);
          if (canInteract) {
            hitsHtml.push(`
              <g class="dots-hit-group" data-edge-type="h" data-edge-idx="${idx}" role="button" tabindex="0" aria-label="Vodorovná čiara, riadok ${r + 1}, stĺpec ${c + 1}">
                <line x1="${x1 + hitInset}" y1="${y1}" x2="${x2 - hitInset}" y2="${y2}" stroke-width="${hitStroke}" class="dots-hit-area" />
                <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${lineStroke}" class="dots-hit-preview p${state.currentPlayer}" />
              </g>
            `);
          }
        } else {
          const isLast = lastMove && lastMove.type === 'h' && lastMove.index === idx;
          if (isLast) {
            lastGlowHtml.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${lineStroke + 7}" class="dots-last-glow p${owner}" />`);
          }
          linesHtml.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${lineStroke}" class="dots-edge p${owner}${isLast ? ' is-last' : ''}" />`);
        }
      }
    }

    // Zvislé hrany
    const vStride = size + 1;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size; c++) {
        const idx = r * vStride + c;
        const x1 = padding + c * step;
        const y1 = padding + r * step;
        const x2 = x1;
        const y2 = padding + (r + 1) * step;
        const owner = state.vEdges[idx];

        if (owner === 0) {
          guidesHtml.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dots-guide" />`);
          if (canInteract) {
            hitsHtml.push(`
              <g class="dots-hit-group" data-edge-type="v" data-edge-idx="${idx}" role="button" tabindex="0" aria-label="Zvislá čiara, riadok ${r + 1}, stĺpec ${c + 1}">
                <line x1="${x1}" y1="${y1 + hitInset}" x2="${x2}" y2="${y2 - hitInset}" stroke-width="${hitStroke}" class="dots-hit-area" />
                <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${lineStroke}" class="dots-hit-preview p${state.currentPlayer}" />
              </g>
            `);
          }
        } else {
          const isLast = lastMove && lastMove.type === 'v' && lastMove.index === idx;
          if (isLast) {
            lastGlowHtml.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${lineStroke + 7}" class="dots-last-glow p${owner}" />`);
          }
          linesHtml.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${lineStroke}" class="dots-edge p${owner}${isLast ? ' is-last' : ''}" />`);
        }
      }
    }

    const dotsHtml = [];
    for (let r = 0; r < dotsPerSide; r++) {
      for (let c = 0; c < dotsPerSide; c++) {
        const cx = padding + c * step;
        const cy = padding + r * step;
        dotsHtml.push(`<circle cx="${cx}" cy="${cy}" r="${dotRadius}" class="dots-dot" />`);
      }
    }

    return `
      <svg class="dots-svg" viewBox="0 0 ${viewSize} ${viewSize}" role="group" aria-label="Hracia plocha Bodky a štvorčeky ${size} krát ${size}">
        <g class="dots-layer-boxes">${boxesHtml.join('')}</g>
        <g class="dots-layer-guides">${guidesHtml.join('')}</g>
        <g class="dots-layer-glow">${lastGlowHtml.join('')}</g>
        <g class="dots-layer-edges">${linesHtml.join('')}</g>
        <g class="dots-layer-dots">${dotsHtml.join('')}</g>
        <g class="dots-layer-hits">${hitsHtml.join('')}</g>
      </svg>
    `;
  }

  function buildStatus() {
    if (state.winner === 'draw') {
      return {
        cls: 'soft-end',
        player: 0,
        text: `Remíza! (${state.scores[1]} : ${state.scores[2]})`,
        right: ''
      };
    }

    if (state.winner) {
      const headline = state.playerCount === 1 && state.winner === 1
        ? 'Výborne, vyhral si!'
        : `Vyhráva ${getPlayerName(state.winner)}!`;
      return {
        cls: 'win',
        player: state.winner,
        text: headline,
        right: `${state.scores[1]} : ${state.scores[2]}`
      };
    }

    if (isBotTurn()) {
      return {
        cls: '',
        player: 2,
        text: `${getPlayerName(2)} premýšľa…`,
        right: ''
      };
    }

    const extraTurn = state.lastMove &&
      state.lastMove.player === state.currentPlayer &&
      state.lastMove.closedBoxes.length > 0;

    if (extraTurn) {
      const count = state.lastMove.closedBoxes.length;
      const boxWord = count === 2 ? 'dva štvorčeky' : 'štvorček';
      const who = state.playerCount === 1 ? 'Uzavrel si' : `${getPlayerName(state.currentPlayer)} uzavrel`;
      return {
        cls: '',
        player: state.currentPlayer,
        text: `${who} ${boxWord}! Ťahá znova`,
        right: ''
      };
    }

    return {
      cls: '',
      player: state.currentPlayer,
      text: state.playerCount === 1 ? 'Tvoj ťah — spoj dve susedné bodky' : `Na ťahu: ${getPlayerName(state.currentPlayer)}`,
      right: ''
    };
  }

  function renderScoreCard(player) {
    const isActive = !state.winner && state.currentPlayer === player;
    const isWinner = state.winner === player;
    const label = getPlayerName(player);
    return `
      <div class="dots-score-card p${player}${isActive ? ' active' : ''}${isWinner ? ' winner' : ''}">
        <div class="dots-score-head">
          <span class="dots-swatch p${player}"></span>
          <span class="dots-score-name">${label}</span>
        </div>
        <div class="dots-score-foot">
          <span class="dots-score-val">${state.scores[player]}</span>
          ${isActive ? '<span class="dots-turn-pill">Na ťahu</span>' : ''}
        </div>
      </div>
    `;
  }

  function render() {
    const status = buildStatus();

    const botControlsHtml = state.playerCount === 1
      ? `
        <div class="controls-grid" style="margin-top:8px;">
          <span class="control-label">Obtiažnosť:</span>
          <div class="pill-group" role="group" aria-label="Obtiažnosť bota">
            <button type="button" class="pill-btn ${state.botDifficulty === 'easy' ? 'active' : ''}" data-bot="easy">Ľahký</button>
            <button type="button" class="pill-btn ${state.botDifficulty === 'hard' ? 'active' : ''}" data-bot="hard">Ťažký</button>
          </div>
        </div>
      `
      : '';

    const rulesModalHtml = showRulesModal
      ? `
        <div id="dots-rules-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="dots-rules-title">
          <div class="modal-card">
            <h2 id="dots-rules-title" class="modal-title">Pravidlá hry Bodky a štvorčeky</h2>
            <ul class="dots-rules-list">
              <li>Striedajte sa v spájaní dvoch susedných bodiek čiarou.</li>
              <li>Kto uzavrie celý štvorček, získa bod a ťahá ešte raz.</li>
              <li>Jedným ťahom môžeš uzavrieť aj dva štvorčeky naraz.</li>
              <li>Vyhráva ten, kto má na konci viac štvorčekov.</li>
            </ul>
            <div class="modal-actions center">
              <button type="button" id="dots-close-rules" class="btn btn-primary">Rozumiem</button>
            </div>
          </div>
        </div>
      `
      : '';

    container.innerHTML = `
      <section class="panel">
        <div class="controls-grid">
          <div class="pill-group" role="group" aria-label="Režim hry">
            <button type="button" class="pill-btn ${state.playerCount === 1 ? 'active' : ''}" data-players="1">Proti botovi</button>
            <button type="button" class="pill-btn ${state.playerCount === 2 ? 'active' : ''}" data-players="2">2 hráči</button>
          </div>
          <div class="pill-group" role="group" aria-label="Veľkosť hracej plochy">
            <button type="button" class="pill-btn ${state.size === 4 ? 'active' : ''}" data-size="4">4×4</button>
            <button type="button" class="pill-btn ${state.size === 6 ? 'active' : ''}" data-size="6">6×6</button>
          </div>
        </div>
        ${botControlsHtml}
      </section>

      <div class="dots-scoreboard" aria-label="Skóre">
        ${renderScoreCard(1)}
        ${renderScoreCard(2)}
      </div>

      <div class="status-banner ${status.cls}">
        <span class="status-left">
          ${status.player ? `<span class="dots-swatch p${status.player}"></span>` : ''}
          <span>${status.text}</span>
        </span>
        ${status.right ? `<span class="control-label">${status.right}</span>` : ''}
      </div>

      <div class="dots-board-wrap">
        ${buildBoardSvg()}
      </div>

      <div class="action-bar">
        <button type="button" class="btn btn-primary" id="dots-restart">
          ${svgIcon('refresh')}
          <span>Nová hra</span>
        </button>
        <button type="button" class="btn btn-secondary" id="dots-rules-btn">
          ${svgIcon('help')}
          <span>Pravidlá</span>
        </button>
      </div>

      ${rulesModalHtml}
    `;

    container.querySelectorAll('[data-players]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ playerCount: Number(btn.dataset.players) });
      });
    });

    container.querySelectorAll('[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ size: Number(btn.dataset.size) });
      });
    });

    container.querySelectorAll('[data-bot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ botDifficulty: btn.dataset.bot });
      });
    });

    container.querySelectorAll('[data-edge-type]').forEach((el) => {
      const type = el.dataset.edgeType;
      const idx = Number(el.dataset.edgeIdx);
      el.addEventListener('click', () => handleEdgeClick(type, idx));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleEdgeClick(type, idx);
        }
      });
    });

    document.getElementById('dots-restart')?.addEventListener('click', () => {
      playSoftClick();
      startNewGame();
    });

    document.getElementById('dots-rules-btn')?.addEventListener('click', () => {
      playSoftClick();
      showRulesModal = true;
      render();
    });

    document.getElementById('dots-close-rules')?.addEventListener('click', () => {
      playSoftClick();
      showRulesModal = false;
      render();
    });

    const rulesBackdrop = document.getElementById('dots-rules-modal');
    if (rulesBackdrop) {
      rulesBackdrop.addEventListener('click', (e) => {
        if (e.target === rulesBackdrop) {
          showRulesModal = false;
          render();
        }
      });
    }
  }

  render();
  scheduleBotIfNeeded();

  return () => {
    clearBotTimer();
  };
}
