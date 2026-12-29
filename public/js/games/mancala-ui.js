import { svgIcon } from '../icons-svg.js';
import {
  playGentleFinish,
  playHintChime,
  playMarimbaWin,
  playSoftClick,
  playWoodTap
} from '../sound.js';
import { loadGameState, saveGameState } from '../storage.js';
import {
  P1_STORE,
  P2_STORE,
  TOTAL_SLOTS,
  applyMove,
  chooseBotMove,
  createMancalaState,
  getStoreIndex,
  isOwnPit
} from './mancala-engine.js';

const STORAGE_ID = 'mancala';
const STEP_DELAY_MS = 165;
const CAPTURE_PAUSE_MS = 220;
const BOT_DELAY_MS = 420;
const MAX_PIT_DOTS = 12;
const MAX_STORE_DOTS = 24;

const BOT_LABELS = {
  easy: 'Ľahký',
  hard: 'Ťažký'
};

function prefersReducedMotion() {
  return Boolean(
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function isValidSavedState(s) {
  if (!s || !Array.isArray(s.pits) || s.pits.length !== TOTAL_SLOTS) return false;
  const validPits = s.pits.every((n) => Number.isInteger(n) && n >= 0 && n <= 48);
  const validPlayer = s.currentPlayer === 1 || s.currentPlayer === 2;
  return validPits && validPlayer;
}

function renderPebblesHtml(count, slotIndex, isStore) {
  const maxDots = isStore ? MAX_STORE_DOTS : MAX_PIT_DOTS;
  const visible = Math.min(count, maxDots);
  if (visible === 0) return '';

  const parts = [];
  for (let i = 0; i < visible; i++) {
    const tone = (slotIndex * 3 + i) % 5;
    parts.push(`<span class="mancala-pebble tone-${tone}"></span>`);
  }
  return parts.join('');
}

function formatStonesWord(n) {
  if (n === 1) return 'kamienok';
  if (n >= 2 && n <= 4) return 'kamienky';
  return 'kamienkov';
}

export function mountMancala(container, { onGameCompleted }) {
  const saved = loadGameState(STORAGE_ID);
  let state = isValidSavedState(saved)
    ? saved
    : createMancalaState({ playerCount: 1, botDifficulty: 'easy' });

  let showRulesModal = false;
  let botTimer = null;
  let animTimers = [];
  let isAnimating = false;
  let animPlayer = null;
  let animPits = null;
  let activeStepSlot = null;
  let sourceSlot = null;
  let captureSlots = new Set();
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

  function clearAnimTimers() {
    for (const id of animTimers) {
      clearTimeout(id);
    }
    animTimers = [];
    isAnimating = false;
    animPlayer = null;
    animPits = null;
    activeStepSlot = null;
    sourceSlot = null;
    captureSlots = new Set();
  }

  function scheduleAnim(fn, delay) {
    const id = setTimeout(() => {
      animTimers = animTimers.filter((t) => t !== id);
      fn();
    }, delay);
    animTimers.push(id);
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

  function commitFinalMove(nextState) {
    const move = nextState.lastMove;
    state = nextState;
    clearAnimTimers();

    if (!state.winner && move) {
      if (move.extraTurn || move.captured > 0) {
        playHintChime();
      }
    }

    persist();
    render();
    handleFinishIfNeeded();
    scheduleBotIfNeeded();
  }

  function executeMove(pitIndex) {
    if (isAnimating || state.winner) return false;
    const nextState = applyMove(state, pitIndex);
    if (nextState === state) return false;

    clearBotTimer();

    if (prefersReducedMotion()) {
      playWoodTap();
      commitFinalMove(nextState);
      return true;
    }

    const move = nextState.lastMove;
    const displayPits = state.pits.slice();
    isAnimating = true;
    animPlayer = move.player;
    animPits = displayPits;
    sourceSlot = pitIndex;
    activeStepSlot = null;
    captureSlots = new Set();

    // Krok 0: zdvihnutie kamienkov z vybranej jamky
    displayPits[pitIndex] = 0;
    playSoftClick();
    render();

    move.steps.forEach((slotIdx, idx) => {
      scheduleAnim(() => {
        displayPits[slotIdx]++;
        activeStepSlot = slotIdx;
        playWoodTap();
        updateBoardSlotsInPlace();
      }, (idx + 1) * STEP_DELAY_MS);
    });

    let finishDelay = (move.steps.length + 1) * STEP_DELAY_MS;

    // Medzikrok pre zajatie kamienkov
    if (move.captured > 0) {
      const ownStore = getStoreIndex(move.player);
      scheduleAnim(() => {
        displayPits[move.captureLandingPit] = 0;
        displayPits[move.capturedFrom] = 0;
        displayPits[ownStore] += move.captured;
        activeStepSlot = ownStore;
        captureSlots = new Set([move.captureLandingPit, move.capturedFrom, ownStore]);
        playHintChime();
        updateBoardSlotsInPlace();
      }, finishDelay);
      finishDelay += CAPTURE_PAUSE_MS;
    }

    // Medzikrok pre záverečné zhrnutie zvyšných kamienkov
    if (move.endedByEmptySide) {
      scheduleAnim(() => {
        for (let i = 0; i < TOTAL_SLOTS; i++) {
          displayPits[i] = nextState.pits[i];
        }
        activeStepSlot = null;
        captureSlots = new Set([P1_STORE, P2_STORE]);
        updateBoardSlotsInPlace();
      }, finishDelay);
      finishDelay += CAPTURE_PAUSE_MS;
    }

    scheduleAnim(() => {
      commitFinalMove(nextState);
    }, finishDelay);

    return true;
  }

  function scheduleBotIfNeeded() {
    clearBotTimer();
    if (isAnimating || !isBotTurn()) return;

    botTimer = setTimeout(() => {
      botTimer = null;
      if (isAnimating || !isBotTurn()) return;
      const pit = chooseBotMove(state, state.botDifficulty);
      if (pit === null) return;
      executeMove(pit);
    }, BOT_DELAY_MS);
  }

  function startNewGame(overrides = {}) {
    clearBotTimer();
    clearAnimTimers();
    state = createMancalaState({
      playerCount: overrides.playerCount ?? state.playerCount,
      botDifficulty: overrides.botDifficulty ?? state.botDifficulty
    });
    completionNotified = false;
    persist();
    render();
    scheduleBotIfNeeded();
  }

  function handlePitClick(pitIndex) {
    if (isAnimating || state.winner || isBotTurn()) return;
    if (!isOwnPit(state.currentPlayer, pitIndex)) return;
    executeMove(pitIndex);
  }

  function buildStatus() {
    const p1 = state.pits[P1_STORE];
    const p2 = state.pits[P2_STORE];

    if (isAnimating) {
      const who = animPlayer === 1 && state.playerCount === 1
        ? 'Rozosievaš kamienky…'
        : `${getPlayerName(animPlayer)} rozosieva…`;
      return {
        cls: '',
        player: animPlayer,
        text: who,
        right: ''
      };
    }

    if (state.winner === 'draw') {
      return {
        cls: 'soft-end',
        player: 0,
        text: `Remíza! (${p1} : ${p2})`,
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
        right: `${p1} : ${p2}`
      };
    }

    const last = state.lastMove;

    if (isBotTurn()) {
      if (last && last.extraTurn && last.player === 2) {
        return {
          cls: '',
          player: 2,
          text: `Extra ťah! ${getPlayerName(2)} ide znova…`,
          right: ''
        };
      }
      if (last && last.captured > 0 && last.player === 1) {
        return {
          cls: '',
          player: 2,
          text: `Zajatie +${last.captured} ${formatStonesWord(last.captured)} — ${getPlayerName(2)} premýšľa…`,
          right: ''
        };
      }
      return {
        cls: '',
        player: 2,
        text: `${getPlayerName(2)} premýšľa…`,
        right: ''
      };
    }

    if (last && last.extraTurn && last.player === state.currentPlayer) {
      const text = state.playerCount === 1
        ? 'Extra ťah! Si znova na ťahu'
        : `Extra ťah! ${getPlayerName(state.currentPlayer)} ide znova`;
      return {
        cls: '',
        player: state.currentPlayer,
        text,
        right: ''
      };
    }

    if (last && last.captured > 0) {
      const captureText = `Zajatie +${last.captured} ${formatStonesWord(last.captured)}`;
      const turnText = state.playerCount === 1 && state.currentPlayer === 1
        ? 'Si na ťahu'
        : `na ťahu: ${getPlayerName(state.currentPlayer)}`;
      return {
        cls: '',
        player: state.currentPlayer,
        text: `${captureText} — ${turnText}`,
        right: ''
      };
    }

    return {
      cls: '',
      player: state.currentPlayer,
      text: state.playerCount === 1
        ? 'Si na ťahu — vyber svoju jamku'
        : `Na ťahu: ${getPlayerName(state.currentPlayer)}`,
      right: ''
    };
  }

  function buildSlotClasses(slotIdx, isStore) {
    const pits = animPits || state.pits;
    const owner = slotIdx <= P1_STORE ? 1 : 2;
    const count = pits[slotIdx];
    const classes = [isStore ? 'mancala-store' : 'mancala-pit', `p${owner}`];

    if (isStore) {
      if (!state.winner && state.currentPlayer === owner && !isAnimating) {
        classes.push('is-turn');
      }
      if (state.winner === owner) {
        classes.push('is-winner');
      }
    } else {
      const playable = !isAnimating && !state.winner && !isBotTurn() &&
        state.currentPlayer === owner && count > 0;
      if (playable) classes.push('is-playable');
      if (count === 0) classes.push('is-empty');
    }

    if (activeStepSlot === slotIdx) classes.push('is-active-step');
    if (sourceSlot === slotIdx) classes.push('is-source');
    if (captureSlots.has(slotIdx)) classes.push('is-capture');

    if (!isAnimating && state.lastMove) {
      const steps = state.lastMove.steps;
      if (steps && steps.length > 0 && steps[steps.length - 1] === slotIdx) {
        classes.push('is-last');
      }
    }

    return classes.join(' ');
  }

  function updateBoardSlotsInPlace() {
    const pits = animPits || state.pits;
    for (let i = 0; i < TOTAL_SLOTS; i++) {
      const el = container.querySelector(`[data-mancala-slot="${i}"]`);
      if (!el) continue;
      const isStore = i === P1_STORE || i === P2_STORE;
      el.className = buildSlotClasses(i, isStore);
      const countEl = el.querySelector('.mancala-count');
      if (countEl) countEl.textContent = String(pits[i]);
      const pebblesEl = el.querySelector('.mancala-pebbles');
      if (pebblesEl) pebblesEl.innerHTML = renderPebblesHtml(pits[i], i, isStore);
    }
  }

  function renderStoreHtml(slotIdx, player) {
    const pits = animPits || state.pits;
    const count = pits[slotIdx];
    const area = player === 1 ? 's1' : 's2';
    const label = getPlayerName(player);
    const cls = buildSlotClasses(slotIdx, true);

    return `
      <div class="${cls}" data-mancala-slot="${slotIdx}" style="grid-area:${area}" aria-label="Domček ${label}: ${count} ${formatStonesWord(count)}">
        <div class="mancala-store-head">
          <span class="mancala-store-label">${label}</span>
          <span class="mancala-count">${count}</span>
        </div>
        <div class="mancala-pebbles is-store" aria-hidden="true">
          ${renderPebblesHtml(count, slotIdx, true)}
        </div>
      </div>
    `;
  }

  function renderPitHtml(slotIdx, player) {
    const pits = animPits || state.pits;
    const count = pits[slotIdx];
    const cls = buildSlotClasses(slotIdx, false);
    const playable = !isAnimating && !state.winner && !isBotTurn() &&
      state.currentPlayer === player && count > 0;
    const pitNumber = player === 1 ? slotIdx + 1 : slotIdx - 6;

    return `
      <button
        type="button"
        class="${cls}"
        data-mancala-slot="${slotIdx}"
        data-pit="${slotIdx}"
        style="grid-area:p${slotIdx}"
        ${playable ? '' : 'disabled'}
        aria-label="${getPlayerName(player)}, jamka ${pitNumber}, ${count} ${formatStonesWord(count)}"
      >
        <div class="mancala-pebbles" aria-hidden="true">
          ${renderPebblesHtml(count, slotIdx, false)}
        </div>
        <span class="mancala-count">${count}</span>
      </button>
    `;
  }

  function buildBoardHtml() {
    const p2Pits = [];
    for (let i = 12; i >= 7; i--) {
      p2Pits.push(renderPitHtml(i, 2));
    }

    const p1Pits = [];
    for (let i = 0; i <= 5; i++) {
      p1Pits.push(renderPitHtml(i, 1));
    }

    return `
      <div class="mancala-board${isAnimating ? ' is-animating' : ''}" role="group" aria-label="Hracia doska Mankala">
        ${renderStoreHtml(P2_STORE, 2)}
        ${p2Pits.join('')}
        ${p1Pits.join('')}
        ${renderStoreHtml(P1_STORE, 1)}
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
        <div id="mancala-rules-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mancala-rules-title">
          <div class="modal-card">
            <h2 id="mancala-rules-title" class="modal-title">Pravidlá hry Mankala</h2>
            <ul class="mancala-rules-list">
              <li>Vyber si svoju jamku – jej kamienky sa po jednom rozosejú proti smeru hodinových ručičiek.</li>
              <li>Do svojho domčeka kamienok vložíš, súperov domček preskakuješ.</li>
              <li><strong>Extra ťah:</strong> Ak posledný kamienok skončí v tvojom domčeku, ideš znova.</li>
              <li><strong>Zajatie:</strong> Ak posledný kamienok padne do tvojej prázdnej jamky, berieš ho aj s kamienkami z protiľahlej súperovej jamky.</li>
              <li>Hra končí, keď má niekto prázdne všetky svoje jamky; súper si zvyšok zoberie do svojho domčeka. Vyhráva vyšší počet.</li>
            </ul>
            <div class="modal-actions center">
              <button type="button" id="mancala-close-rules" class="btn btn-primary">Rozumiem</button>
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
        </div>
        ${botControlsHtml}
      </section>

      <div class="status-banner ${status.cls}">
        <span class="status-left">
          ${status.player ? `<span class="mancala-swatch p${status.player}"></span>` : ''}
          <span>${status.text}</span>
        </span>
        ${status.right ? `<span class="control-label">${status.right}</span>` : ''}
      </div>

      <div class="mancala-board-wrap">
        ${buildBoardHtml()}
      </div>

      <div class="action-bar">
        <button type="button" class="btn btn-primary" id="mancala-restart">
          ${svgIcon('refresh')}
          <span>Nová hra</span>
        </button>
        <button type="button" class="btn btn-secondary" id="mancala-rules-btn">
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

    container.querySelectorAll('[data-bot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ botDifficulty: btn.dataset.bot });
      });
    });

    container.querySelectorAll('[data-pit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handlePitClick(Number(btn.dataset.pit));
      });
    });

    document.getElementById('mancala-restart')?.addEventListener('click', () => {
      playSoftClick();
      startNewGame();
    });

    document.getElementById('mancala-rules-btn')?.addEventListener('click', () => {
      playSoftClick();
      showRulesModal = true;
      render();
    });

    document.getElementById('mancala-close-rules')?.addEventListener('click', () => {
      playSoftClick();
      showRulesModal = false;
      render();
    });

    const rulesBackdrop = document.getElementById('mancala-rules-modal');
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
    clearAnimTimers();
  };
}
