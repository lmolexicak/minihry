import { LOGIK_COLORS, svgIcon } from '../icons-svg.js';
import { playGentleFinish, playMarimbaWin, playSoftClick, playWoodTap } from '../sound.js';
import { loadGameState, saveGameState } from '../storage.js';
import {
  LOGIK_MODES,
  createLogikState,
  placeColorInRow,
  submitGuess
} from './logik-engine.js';

const STORAGE_ID = 'logik';

function renderStoneContent(colorIndex) {
  if (colorIndex === null || colorIndex === undefined) return '';
  const color = LOGIK_COLORS[colorIndex];
  if (!color) return '';
  return svgIcon(color.symbol);
}

function renderFeedbackCluster(codeLength, exact, misplaced) {
  const pegs = [];
  for (let i = 0; i < exact; i++) pegs.push('exact');
  for (let i = 0; i < misplaced; i++) pegs.push('misplaced');
  while (pegs.length < codeLength) pegs.push('empty');

  if (codeLength <= 3) {
    return `
      <div class="logik-feedback" aria-label="${exact} presne, ${misplaced} iné miesto">
        <div class="logik-feedback-row">
          ${pegs.map((type) => `<span class="peg-dot ${type}"></span>`).join('')}
        </div>
      </div>
    `;
  }

  const topCount = Math.ceil(codeLength / 2); // 2 for len 4, 3 for len 5
  const top = pegs.slice(0, topCount);
  const bottom = pegs.slice(topCount);

  return `
    <div class="logik-feedback" aria-label="${exact} presne, ${misplaced} iné miesto">
      <div class="logik-feedback-row">
        ${top.map((type) => `<span class="peg-dot ${type}"></span>`).join('')}
      </div>
      <div class="logik-feedback-row">
        ${bottom.map((type) => `<span class="peg-dot ${type}"></span>`).join('')}
      </div>
    </div>
  `;
}

export function mountLogik(container, { onGameCompleted }) {
  const saved = loadGameState(STORAGE_ID);
  let state = saved && Array.isArray(saved.secret) && Array.isArray(saved.currentGuess)
    ? saved
    : createLogikState({ modeId: 'classic', playerMode: 1 });
  let completionNotified = state.phase === 'won' || state.phase === 'lost';

  function persist() {
    saveGameState(STORAGE_ID, state);
  }

  function startNewGame(overrides = {}) {
    const modeId = overrides.modeId ?? state.modeId;
    const playerMode = overrides.playerMode ?? state.playerMode;
    const allowDuplicates = overrides.allowDuplicates !== undefined
      ? overrides.allowDuplicates
      : (overrides.modeId ? LOGIK_MODES[overrides.modeId].allowDuplicates : state.allowDuplicates);

    state = createLogikState({ modeId, allowDuplicates, playerMode });
    completionNotified = false;
    persist();
    render();
  }

  function handlePalettePick(colorIndex) {
    const isSetup = state.phase === 'setup';
    const isPlaying = state.phase === 'playing';
    if (!isSetup && !isPlaying) return;

    const targetRow = isSetup ? state.secret : state.currentGuess;
    const res = placeColorInRow(targetRow, colorIndex, state.selectedSlot, state.allowDuplicates);
    if (!res.placed) return;

    playWoodTap();
    if (isSetup) {
      state = { ...state, secret: res.row, selectedSlot: res.selectedSlot };
    } else {
      state = { ...state, currentGuess: res.row, selectedSlot: res.selectedSlot };
    }
    persist();
    render();
  }

  function renderPalette(activeRow) {
    const usedSet = new Set(activeRow.filter((v) => v !== null));
    const selectedValue = state.selectedSlot !== null ? activeRow[state.selectedSlot] : null;
    const colors = LOGIK_COLORS.slice(0, state.colorCount);

    return `
      <div class="logik-palette" aria-label="Paleta farieb">
        ${colors.map((col) => {
          const blocked = !state.allowDuplicates && usedSet.has(col.id) && selectedValue !== col.id;
          return `
            <button
              type="button"
              class="palette-stone"
              data-pick-color="${col.id}"
              style="background:${col.hex};color:${col.ink}"
              aria-label="${col.name}"
              ${blocked ? 'disabled' : ''}
            >
              ${svgIcon(col.symbol)}
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function render() {
    const preset = LOGIK_MODES[state.modeId] || LOGIK_MODES.classic;

    const dupToggleHtml = preset.canToggleDuplicates
      ? `
        <div class="controls-grid" style="margin-top:8px;">
          <span class="control-label">Opakovanie farieb:</span>
          <div class="pill-group" role="group" aria-label="Opakovanie farieb">
            <button type="button" class="pill-btn ${!state.allowDuplicates ? 'active' : ''}" data-dup="false">Bez opakovania</button>
            <button type="button" class="pill-btn ${state.allowDuplicates ? 'active' : ''}" data-dup="true">S opakovaním</button>
          </div>
        </div>
      `
      : '';

    const controlsHtml = `
      <section class="panel">
        <div class="controls-grid">
          <div class="pill-group" role="group" aria-label="Režim Logiku">
            ${Object.values(LOGIK_MODES).map((m) => `
              <button type="button" class="pill-btn ${state.modeId === m.id ? 'active' : ''}" data-mode="${m.id}">
                ${m.label}
              </button>
            `).join('')}
          </div>
          <div class="pill-group" role="group" aria-label="Počet hráčov">
            <button type="button" class="pill-btn ${state.playerMode === 1 ? 'active' : ''}" data-pmode="1">1 hráč</button>
            <button type="button" class="pill-btn ${state.playerMode === 2 ? 'active' : ''}" data-pmode="2">2 hráči</button>
          </div>
        </div>
        ${dupToggleHtml}
      </section>
    `;

    let bodyHtml = '';

    if (state.phase === 'setup') {
      const ready = state.secret.every((v) => v !== null);
      bodyHtml = `
        <div class="status-banner">
          <span>Hráč 1: Tajne naklikaj kód (${state.codeLength} farby)</span>
        </div>

        <div class="panel">
          <div class="logik-row active-row len-${state.codeLength}" style="border:none;box-shadow:none;padding:4px 0;">
            <div class="logik-slots">
              ${state.secret.map((val, idx) => {
                const col = val !== null ? LOGIK_COLORS[val] : null;
                const style = col ? `background:${col.hex};color:${col.ink}` : '';
                const cls = ['logik-slot'];
                if (col) cls.push('filled');
                if (state.selectedSlot === idx) cls.push('selected');
                return `
                  <button type="button" class="${cls.join(' ')}" data-slot="${idx}" style="${style}" aria-label="Pozícia kódu ${idx + 1}">
                    ${renderStoneContent(val)}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        ${renderPalette(state.secret)}

        <div class="action-bar">
          <button type="button" class="btn btn-secondary" id="logik-clear-setup">
            ${svgIcon('erase')}
            <span>Vymazať</span>
          </button>
          <button type="button" class="btn btn-primary" id="logik-lock-secret" ${ready ? '' : 'disabled'}>
            ${svgIcon('check')}
            <span>Skryť kód a podať mobil</span>
          </button>
        </div>
      `;
    } else if (state.phase === 'handoff') {
      bodyHtml = `
        <section class="panel handoff-card">
          <h3>Kód je bezpečne skrytý</h3>
          <p>Podaj mobil druhému hráčovi. Keď bude pripravený, môže začať hádať tajný kód.</p>
          <button type="button" class="btn btn-primary" id="logik-start-p2">
            ${svgIcon('check')}
            <span>Začať hádať</span>
          </button>
        </section>
      `;
    } else {
      const remaining = state.maxAttempts - state.attempts.length;
      let statusClass = '';
      let statusText = `Pokus ${Math.min(state.attempts.length + 1, state.maxAttempts)} z ${state.maxAttempts}`;

      if (state.phase === 'won') {
        statusClass = 'win';
        statusText = `Skvelé! Tajný kód si uhádol na ${state.attempts.length}. pokus.`;
      } else if (state.phase === 'lost') {
        statusClass = 'soft-end';
        statusText = 'Pokusy sa minuli. Pozri si tajný kód nižšie a skús to znova!';
      }

      const attemptsHtml = state.attempts.map((att, rIdx) => `
        <div class="logik-row len-${state.codeLength}">
          <span class="logik-row-num">${rIdx + 1}</span>
          <div class="logik-slots">
            ${att.guess.map((val) => {
              const col = LOGIK_COLORS[val];
              return `
                <span class="logik-slot filled" style="background:${col.hex};color:${col.ink}" aria-label="${col.name}">
                  ${renderStoneContent(val)}
                </span>
              `;
            }).join('')}
          </div>
          ${renderFeedbackCluster(state.codeLength, att.exact, att.misplaced)}
        </div>
      `).join('');

      const activeRowHtml = state.phase === 'playing'
        ? `
          <div class="logik-row active-row len-${state.codeLength}">
            <span class="logik-row-num">${state.attempts.length + 1}</span>
            <div class="logik-slots">
              ${state.currentGuess.map((val, idx) => {
                const col = val !== null ? LOGIK_COLORS[val] : null;
                const style = col ? `background:${col.hex};color:${col.ink}` : '';
                const cls = ['logik-slot'];
                if (col) cls.push('filled');
                if (state.selectedSlot === idx) cls.push('selected');
                return `
                  <button type="button" class="${cls.join(' ')}" data-slot="${idx}" style="${style}" aria-label="Pozícia ${idx + 1}">
                    ${renderStoneContent(val)}
                  </button>
                `;
              }).join('')}
            </div>
            ${renderFeedbackCluster(state.codeLength, 0, 0)}
          </div>
        `
        : '';

      const secretRevealHtml = state.phase === 'won' || state.phase === 'lost'
        ? `
          <div class="logik-secret-reveal" aria-label="Tajný kód">
            <span class="control-label">Tajný kód:</span>
            ${state.secret.map((val) => {
              const col = LOGIK_COLORS[val];
              return `
                <span class="logik-slot filled" style="background:${col.hex};color:${col.ink}" aria-label="${col.name}">
                  ${renderStoneContent(val)}
                </span>
              `;
            }).join('')}
          </div>
        `
        : '';

      const guessReady = state.currentGuess.every((v) => v !== null);
      const hasAnyGuess = state.currentGuess.some((v) => v !== null);

      const bottomControlsHtml = state.phase === 'playing'
        ? `
          ${renderPalette(state.currentGuess)}
          <div class="action-bar">
            <button type="button" class="btn btn-secondary" id="logik-clear-row" ${hasAnyGuess ? '' : 'disabled'}>
              ${svgIcon('erase')}
              <span>Vymazať krok</span>
            </button>
            <button type="button" class="btn btn-primary" id="logik-submit" ${guessReady ? '' : 'disabled'}>
              ${svgIcon('check')}
              <span>Skontrolovať</span>
            </button>
          </div>
        `
        : `
          <div class="action-bar">
            <button type="button" class="btn btn-primary" id="logik-new-game">
              ${svgIcon('refresh')}
              <span>Nová hra</span>
            </button>
          </div>
        `;

      bodyHtml = `
        <div class="logik-legend">
          <span class="legend-item"><span class="peg-dot exact"></span> správna farba aj miesto</span>
          <span class="legend-item"><span class="peg-dot misplaced"></span> správna farba inde</span>
        </div>

        <div class="status-banner ${statusClass}">
          <span>${statusText}</span>
          ${state.phase === 'playing' ? `<span class="control-label">Zostáva: ${remaining}</span>` : ''}
        </div>

        ${secretRevealHtml}

        <div class="logik-board">
          ${attemptsHtml}
          ${activeRowHtml}
        </div>

        ${bottomControlsHtml}
      `;
    }

    container.innerHTML = controlsHtml + bodyHtml;

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ modeId: btn.dataset.mode });
      });
    });

    container.querySelectorAll('[data-pmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ playerMode: Number(btn.dataset.pmode) });
      });
    });

    container.querySelectorAll('[data-dup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ allowDuplicates: btn.dataset.dup === 'true' });
      });
    });

    container.querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slot);
        playSoftClick();
        state = {
          ...state,
          selectedSlot: state.selectedSlot === idx ? null : idx
        };
        render();
      });
    });

    container.querySelectorAll('[data-pick-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handlePalettePick(Number(btn.dataset.pickColor));
      });
    });

    document.getElementById('logik-clear-setup')?.addEventListener('click', () => {
      playSoftClick();
      state = {
        ...state,
        secret: new Array(state.codeLength).fill(null),
        selectedSlot: null
      };
      persist();
      render();
    });

    document.getElementById('logik-lock-secret')?.addEventListener('click', () => {
      if (state.secret.some((v) => v === null)) return;
      playSoftClick();
      state = { ...state, phase: 'handoff', selectedSlot: null };
      persist();
      render();
    });

    document.getElementById('logik-start-p2')?.addEventListener('click', () => {
      playSoftClick();
      state = { ...state, phase: 'playing', selectedSlot: null };
      persist();
      render();
    });

    document.getElementById('logik-clear-row')?.addEventListener('click', () => {
      playSoftClick();
      state = {
        ...state,
        currentGuess: new Array(state.codeLength).fill(null),
        selectedSlot: null
      };
      persist();
      render();
    });

    document.getElementById('logik-submit')?.addEventListener('click', () => {
      const next = submitGuess(state);
      if (next === state) return;
      state = next;
      if (state.phase === 'won') {
        playMarimbaWin();
        if (!completionNotified) {
          completionNotified = true;
          onGameCompleted();
        }
      } else if (state.phase === 'lost') {
        playGentleFinish();
        if (!completionNotified) {
          completionNotified = true;
          onGameCompleted();
        }
      } else {
        playWoodTap();
      }
      persist();
      render();
    });

    document.getElementById('logik-new-game')?.addEventListener('click', () => {
      playSoftClick();
      startNewGame();
    });
  }

  render();

  return () => {};
}
