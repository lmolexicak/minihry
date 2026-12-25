import { svgIcon } from '../icons-svg.js';
import { playHintChime, playMarimbaWin, playSoftClick, playWoodTap } from '../sound.js';
import { loadGameState, saveGameState } from '../storage.js';
import {
  MILLS,
  NODE_COORDS,
  PIECES_PER_PLAYER,
  applyMove,
  canUndo,
  chooseBotMove,
  countPieces,
  createMlynState,
  getOpponent,
  getPlayerPhase,
  getRemovablePieces,
  getValidDestinations,
  undoMove
} from './mlyn-engine.js';

const STORAGE_ID = 'mlyn';
const BOARD_PADDING = 36;
const BOARD_STEP = 48;
const SVG_NS = 'http://www.w3.org/2000/svg';

const ANIM_MOVE_MS = 280;
const ANIM_PLACE_MS = 220;
const ANIM_REMOVE_MS = 240;
const BOT_MOVE_DELAY_MS = 300;
const BOT_CAPTURE_DELAY_MS = 360;

const BOT_LABELS = {
  turtle: 'Korytnačka',
  fox: 'Líška',
  owl: 'Sova'
};

const THEME_CONFIG = {
  walnut: {
    label: 'Tmavý orech',
    p1Name: 'Ebenové',
    p2Name: 'Zlaté',
    p1Swatch: '#25211E',
    p2Swatch: '#D4A847'
  },
  light: {
    label: 'Svetlý',
    p1Name: 'Terakota',
    p2Name: 'Šalvia',
    p1Swatch: '#C96B4B',
    p2Swatch: '#537A62'
  }
};

function nodePos(index) {
  const [col, row] = NODE_COORDS[index];
  return {
    x: BOARD_PADDING + col * BOARD_STEP,
    y: BOARD_PADDING + row * BOARD_STEP
  };
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function prefersReducedMotion() {
  return Boolean(
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function renderPieceVisualSvg(x, y, player, isWalnut) {
  const fillId = isWalnut
    ? (player === 1 ? 'url(#mlyn-ebony)' : 'url(#mlyn-gold)')
    : (player === 1 ? 'url(#mlyn-terracotta)' : 'url(#mlyn-sage)');
  const strokeCol = isWalnut
    ? (player === 1 ? '#524942' : '#855E16')
    : (player === 1 ? '#8F462E' : '#355442');
  const ringAlpha = player === 1 && isWalnut ? '0.14' : '0.26';
  const glintAlpha = player === 1 && isWalnut ? '0.2' : '0.35';

  return `
    <circle cx="${x + 1.2}" cy="${y + 2.4}" r="13.2" fill="rgba(16, 10, 6, 0.36)" />
    <circle cx="${x}" cy="${y}" r="13.2" fill="${fillId}" stroke="${strokeCol}" stroke-width="1.4" />
    <circle cx="${x}" cy="${y}" r="9.4" fill="none" stroke="rgba(255, 250, 240, ${ringAlpha})" stroke-width="1" />
    <ellipse cx="${x - 3.6}" cy="${y - 4.4}" rx="4.2" ry="2.5" transform="rotate(-24 ${x - 3.6} ${y - 4.4})" fill="rgba(255, 255, 255, ${glintAlpha})" />
  `;
}

function isValidSavedState(s) {
  return Boolean(
    s &&
    Array.isArray(s.board) &&
    s.board.length === 24 &&
    s.inHand &&
    typeof s.inHand[1] === 'number' &&
    typeof s.inHand[2] === 'number'
  );
}

export function mountMlyn(container, { onGameCompleted }) {
  const saved = loadGameState(STORAGE_ID);
  let boardTheme = saved?.boardTheme === 'light' ? 'light' : 'walnut';
  let state = isValidSavedState(saved?.state)
    ? saved.state
    : createMlynState({ playerCount: 1, botDifficulty: 'fox', humanPlayer: 1, allowFlying: true });

  let selectedNode = null;
  let lastMove = null;
  let showRulesModal = false;
  let botTimer = null;
  let animRafId = null;
  let isAnimating = false;
  let activeAnimDone = null;
  let completionNotified = Boolean(state.winner);

  function persist() {
    saveGameState(STORAGE_ID, { boardTheme, state });
  }

  function clearBotTimer() {
    if (botTimer !== null) {
      clearTimeout(botTimer);
      botTimer = null;
    }
  }

  function clearAnimation() {
    if (animRafId !== null) {
      cancelAnimationFrame(animRafId);
      animRafId = null;
    }
    isAnimating = false;
    activeAnimDone = null;
  }

  function cancelPendingWork() {
    clearBotTimer();
    clearAnimation();
  }

  function flushActiveAnimation() {
    if (!isAnimating && animRafId === null) return null;
    if (animRafId !== null) {
      cancelAnimationFrame(animRafId);
      animRafId = null;
    }
    isAnimating = false;
    const done = activeAnimDone;
    activeAnimDone = null;
    return done;
  }

  function isBotTurn() {
    return state.playerCount === 1 && !state.winner && state.currentPlayer !== state.humanPlayer;
  }

  function getPieceName(player) {
    const cfg = THEME_CONFIG[boardTheme] || THEME_CONFIG.walnut;
    return player === 1 ? cfg.p1Name : cfg.p2Name;
  }

  function getPlayerLabel(player) {
    if (state.playerCount === 1) {
      return player === state.humanPlayer ? 'Ty' : BOT_LABELS[state.botDifficulty];
    }
    return `Hráč ${player} (${getPieceName(player)})`;
  }

  function handleFinishIfNeeded() {
    if (state.winner && !completionNotified) {
      completionNotified = true;
      playMarimbaWin();
      onGameCompleted();
    }
  }

  function runPieceAnimation(spec, onDone) {
    const svgEl = container.querySelector('.mlyn-svg');
    const layer = svgEl?.querySelector('.mlyn-anim-layer');
    if (!svgEl || !layer) {
      isAnimating = false;
      activeAnimDone = null;
      if (onDone) onDone();
      return;
    }

    const isWalnut = boardTheme === 'walnut';
    const hiddenEl = spec.type !== 'remove'
      ? svgEl.querySelector(`.mlyn-piece[data-piece="${spec.to}"]`)
      : null;

    const g = document.createElementNS(SVG_NS, 'g');
    g.innerHTML = renderPieceVisualSvg(0, 0, spec.player, isWalnut);
    layer.innerHTML = '';
    layer.appendChild(g);

    const fromPos = spec.type === 'move' ? nodePos(spec.from) : nodePos(spec.to);
    const toPos = nodePos(spec.to);

    function applyFrame(progress) {
      const eased = easeOutCubic(progress);
      if (spec.type === 'move') {
        const cx = fromPos.x + (toPos.x - fromPos.x) * eased;
        const cy = fromPos.y + (toPos.y - fromPos.y) * eased;
        g.setAttribute('transform', `translate(${cx.toFixed(2)}, ${cy.toFixed(2)})`);
      } else if (spec.type === 'place') {
        const scale = 0.65 + 0.35 * eased;
        g.setAttribute('transform', `translate(${toPos.x}, ${toPos.y}) scale(${scale.toFixed(3)})`);
        g.setAttribute('opacity', eased.toFixed(3));
      } else if (spec.type === 'remove') {
        const scale = 1 - 0.45 * eased;
        const opacity = 1 - eased;
        g.setAttribute('transform', `translate(${toPos.x}, ${toPos.y}) scale(${scale.toFixed(3)})`);
        g.setAttribute('opacity', opacity.toFixed(3));
      }
    }

    applyFrame(0);
    activeAnimDone = onDone;

    let startTime = null;
    function step(timestamp) {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / spec.duration);
      applyFrame(progress);

      if (progress < 1) {
        animRafId = requestAnimationFrame(step);
        return;
      }

      layer.innerHTML = '';
      if (hiddenEl) hiddenEl.classList.remove('is-anim-hidden');
      svgEl.classList.remove('is-animating');
      animRafId = null;
      isAnimating = false;
      const done = activeAnimDone;
      activeAnimDone = null;
      if (done) done();
    }

    animRafId = requestAnimationFrame(step);
  }

  function executeMove(move) {
    const actingPlayer = state.currentPlayer;
    const removedPlayer = move.type === 'capture' ? state.board[move.to] : 0;
    const next = applyMove(state, move);
    if (next === state) return false;

    state = next;
    selectedNode = null;

    if (move.type === 'place') {
      lastMove = { type: 'place', from: null, to: move.to, removed: null };
    } else if (move.type === 'move') {
      lastMove = { type: 'move', from: move.from, to: move.to, removed: null };
    } else if (move.type === 'capture') {
      lastMove = { type: 'remove', from: null, to: null, removed: move.to };
    }

    if (!state.winner) {
      if (state.pendingCapture) {
        playHintChime();
      } else if (move.type === 'capture') {
        playSoftClick();
      } else {
        playWoodTap();
      }
    }

    persist();

    const afterAnim = () => {
      handleFinishIfNeeded();
      scheduleBotIfNeeded();
    };

    if (prefersReducedMotion()) {
      render();
      afterAnim();
      return true;
    }

    if (move.type === 'move') {
      isAnimating = true;
      render({ hiddenPieceIdx: move.to });
      runPieceAnimation({
        type: 'move',
        from: move.from,
        to: move.to,
        player: actingPlayer,
        duration: ANIM_MOVE_MS
      }, afterAnim);
    } else if (move.type === 'place') {
      isAnimating = true;
      render({ hiddenPieceIdx: move.to });
      runPieceAnimation({
        type: 'place',
        to: move.to,
        player: actingPlayer,
        duration: ANIM_PLACE_MS
      }, afterAnim);
    } else if (move.type === 'capture' && removedPlayer) {
      isAnimating = true;
      render();
      runPieceAnimation({
        type: 'remove',
        to: move.to,
        player: removedPlayer,
        duration: ANIM_REMOVE_MS
      }, afterAnim);
    } else {
      render();
      afterAnim();
    }

    return true;
  }

  function scheduleBotIfNeeded() {
    clearBotTimer();
    if (!isBotTurn() || isAnimating) return;

    const delay = state.pendingCapture ? BOT_CAPTURE_DELAY_MS : BOT_MOVE_DELAY_MS;
    botTimer = setTimeout(() => {
      botTimer = null;
      if (!isBotTurn() || isAnimating) return;
      const move = chooseBotMove(state, state.botDifficulty);
      if (!move) return;
      executeMove(move);
    }, delay);
  }

  function startNewGame(overrides = {}) {
    cancelPendingWork();
    state = createMlynState({
      playerCount: overrides.playerCount ?? state.playerCount,
      botDifficulty: overrides.botDifficulty ?? state.botDifficulty,
      humanPlayer: overrides.humanPlayer ?? state.humanPlayer,
      allowFlying: overrides.allowFlying ?? state.allowFlying
    });
    selectedNode = null;
    lastMove = null;
    completionNotified = false;
    persist();
    render();
    scheduleBotIfNeeded();
  }

  function handleNodeClick(index) {
    if (state.winner || isBotTurn() || isAnimating) return;

    if (state.pendingCapture) {
      const opp = getOpponent(state.currentPlayer);
      const removable = getRemovablePieces(state.board, opp);
      if (!removable.includes(index)) return;
      executeMove({ type: 'capture', to: index });
      return;
    }

    const phase = getPlayerPhase(state, state.currentPlayer);

    if (phase === 'placing') {
      if (state.board[index] !== 0) return;
      executeMove({ type: 'place', to: index });
      return;
    }

    // Moving or Flying phase
    if (state.board[index] === state.currentPlayer) {
      if (selectedNode === index) {
        selectedNode = null;
      } else {
        const dests = getValidDestinations(state, index);
        selectedNode = dests.length > 0 ? index : null;
      }
      playSoftClick();
      render();
      return;
    }

    if (selectedNode !== null && state.board[index] === 0) {
      const dests = getValidDestinations(state, selectedNode);
      if (!dests.includes(index)) return;
      executeMove({ type: 'move', from: selectedNode, to: index });
    }
  }

  function buildBoardSvg(hiddenPieceIdx = -1) {
    const isWalnut = boardTheme === 'walnut';
    const validTargets = selectedNode !== null ? new Set(getValidDestinations(state, selectedNode)) : new Set();
    const removableSet = state.pendingCapture && !isBotTurn()
      ? new Set(getRemovablePieces(state.board, getOpponent(state.currentPlayer)))
      : new Set();
    const millNodes = new Set(state.lastMill || []);

    // Find full mill triples to softly connect when a mill is highlighted
    const highlightMillLines = [];
    if (state.lastMill && state.lastMill.length >= 3) {
      for (const mill of MILLS) {
        if (mill.every((n) => millNodes.has(n))) {
          const a = nodePos(mill[0]);
          const c = nodePos(mill[2]);
          highlightMillLines.push(`<line x1="${a.x}" y1="${a.y}" x2="${c.x}" y2="${c.y}" class="mlyn-mill-line" />`);
        }
      }
    }

    const p0 = nodePos(0);
    const p23 = nodePos(23);
    const p3 = nodePos(3);
    const p20 = nodePos(20);
    const p6 = nodePos(6);
    const p17 = nodePos(17);

    const p1 = nodePos(1);
    const p7 = nodePos(7);
    const p16 = nodePos(16);
    const p22 = nodePos(22);
    const p9 = nodePos(9);
    const p11 = nodePos(11);
    const p12 = nodePos(12);
    const p14 = nodePos(14);

    const trackGeometry = `
      <rect x="${p0.x}" y="${p0.y}" width="${p23.x - p0.x}" height="${p23.y - p0.y}" rx="3" fill="none" />
      <rect x="${p3.x}" y="${p3.y}" width="${p20.x - p3.x}" height="${p20.y - p3.y}" rx="3" fill="none" />
      <rect x="${p6.x}" y="${p6.y}" width="${p17.x - p6.x}" height="${p17.y - p6.y}" rx="3" fill="none" />
      <line x1="${p1.x}" y1="${p1.y}" x2="${p7.x}" y2="${p7.y}" />
      <line x1="${p16.x}" y1="${p16.y}" x2="${p22.x}" y2="${p22.y}" />
      <line x1="${p9.x}" y1="${p9.y}" x2="${p11.x}" y2="${p11.y}" />
      <line x1="${p12.x}" y1="${p12.y}" x2="${p14.x}" y2="${p14.y}" />
    `;

    const woodGrain = isWalnut
      ? `
        <g opacity="0.16" stroke="#24160D" stroke-width="1.4" fill="none">
          <path d="M8 46 Q 110 38, 220 50 T 352 44" />
          <path d="M8 118 Q 140 128, 250 112 T 352 120" />
          <path d="M8 194 Q 120 184, 240 198 T 352 190" />
          <path d="M8 268 Q 150 278, 260 264 T 352 272" />
          <path d="M8 326 Q 130 318, 240 330 T 352 324" />
        </g>
      `
      : `
        <g opacity="0.14" stroke="#B7A183" stroke-width="1.2" fill="none">
          <path d="M8 58 Q 120 52, 230 62 T 352 56" />
          <path d="M8 162 Q 140 170, 250 158 T 352 164" />
          <path d="M8 282 Q 130 276, 240 286 T 352 280" />
        </g>
      `;

    const holesHtml = [];
    const piecesHtml = [];
    const hitsHtml = [];

    const lastFrom = lastMove && lastMove.type === 'move' ? lastMove.from : -1;
    const lastTo = lastMove && (lastMove.type === 'place' || lastMove.type === 'move') ? lastMove.to : -1;
    const lastRemoved = lastMove && lastMove.type === 'remove' ? lastMove.removed : -1;

    for (let idx = 0; idx < 24; idx++) {
      const { x, y } = nodePos(idx);
      const val = state.board[idx];
      const isTarget = validTargets.has(idx);
      const isSelected = selectedNode === idx;
      const isRemovable = removableSet.has(idx);
      const isMillNode = millNodes.has(idx);
      const isLastTo = idx === lastTo;
      const isHidden = idx === hiddenPieceIdx;

      // Carved hole socket
      holesHtml.push(`
        <circle cx="${x}" cy="${y + 1}" r="6.4" class="mlyn-hole-rim" />
        <circle cx="${x}" cy="${y}" r="5.6" class="mlyn-hole" />
      `);

      // Subtle last-move origin or removed indicator on empty hole
      if (val === 0 && !isTarget) {
        if (idx === lastFrom) {
          holesHtml.push(`<circle cx="${x}" cy="${y}" r="11.5" class="mlyn-last-from-ring" />`);
        } else if (idx === lastRemoved) {
          holesHtml.push(`<circle cx="${x}" cy="${y}" r="11.5" class="mlyn-last-removed-ring" />`);
        }
      }

      // Valid move destination highlight
      if (isTarget) {
        holesHtml.push(`
          <circle cx="${x}" cy="${y}" r="11.5" class="mlyn-target-ring" />
          <circle cx="${x}" cy="${y}" r="4.5" class="mlyn-target-dot" />
        `);
      }

      if (val !== 0) {
        const rings = [];
        if (isSelected) {
          rings.push(`<circle cx="${x}" cy="${y}" r="17.5" class="mlyn-selected-ring" />`);
        }
        if (isMillNode) {
          rings.push(`<circle cx="${x}" cy="${y}" r="17.5" class="mlyn-mill-ring" />`);
        }
        if (isRemovable) {
          rings.push(`<circle cx="${x}" cy="${y}" r="18" class="mlyn-removable-ring" />`);
        }
        if (isLastTo && !isSelected && !isRemovable && !isMillNode) {
          rings.push(`<circle cx="${x}" cy="${y}" r="16.4" class="mlyn-last-ring" />`);
        }

        piecesHtml.push(`
          <g class="mlyn-piece ${isSelected ? 'is-selected' : ''} ${isRemovable ? 'is-removable' : ''} ${isHidden ? 'is-anim-hidden' : ''}" data-piece="${idx}">
            ${rings.join('')}
            ${renderPieceVisualSvg(x, y, val, isWalnut)}
          </g>
        `);
      }

      const clickable = !state.winner && !isBotTurn() && (
        (state.pendingCapture && isRemovable) ||
        (!state.pendingCapture && getPlayerPhase(state, state.currentPlayer) === 'placing' && val === 0) ||
        (!state.pendingCapture && getPlayerPhase(state, state.currentPlayer) !== 'placing' && (val === state.currentPlayer || isTarget))
      );

      hitsHtml.push(`
        <circle
          cx="${x}"
          cy="${y}"
          r="22"
          fill="transparent"
          class="mlyn-hit ${clickable ? 'is-clickable' : ''}"
          data-node="${idx}"
          role="button"
          tabindex="${clickable ? '0' : '-1'}"
          aria-label="Pole ${idx + 1}${val === 1 ? `, ${getPieceName(1)}` : val === 2 ? `, ${getPieceName(2)}` : ', voľné'}"
        />
      `);
    }

    return `
      <svg class="mlyn-svg theme-${boardTheme} ${isAnimating ? 'is-animating' : ''}" viewBox="0 0 360 360" role="group" aria-label="Hracia doska Mlyn">
        <defs>
          <linearGradient id="mlyn-wood-walnut" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#6B4A33" />
            <stop offset="50%" stop-color="#583B27" />
            <stop offset="100%" stop-color="#452D1D" />
          </linearGradient>
          <linearGradient id="mlyn-wood-light" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F6EEDF" />
            <stop offset="55%" stop-color="#EFE4CF" />
            <stop offset="100%" stop-color="#E4D5BB" />
          </linearGradient>

          <radialGradient id="mlyn-ebony" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#4B443E" />
            <stop offset="55%" stop-color="#24201D" />
            <stop offset="100%" stop-color="#14110F" />
          </radialGradient>
          <radialGradient id="mlyn-gold" cx="32%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#F7DF92" />
            <stop offset="50%" stop-color="#D6A947" />
            <stop offset="100%" stop-color="#9A6F1F" />
          </radialGradient>

          <radialGradient id="mlyn-terracotta" cx="34%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#E08B6B" />
            <stop offset="55%" stop-color="#C96B4B" />
            <stop offset="100%" stop-color="#9B4C32" />
          </radialGradient>
          <radialGradient id="mlyn-sage" cx="34%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#7EA68C" />
            <stop offset="55%" stop-color="#588067" />
            <stop offset="100%" stop-color="#3C5E49" />
          </radialGradient>
        </defs>

        <rect x="2" y="2" width="356" height="356" rx="22" fill="${isWalnut ? 'url(#mlyn-wood-walnut)' : 'url(#mlyn-wood-light)'}" stroke="${isWalnut ? '#362115' : '#D4C2A6'}" stroke-width="3" />
        <rect x="10" y="10" width="340" height="340" rx="16" fill="none" stroke="${isWalnut ? 'rgba(244, 219, 184, 0.14)' : 'rgba(255, 253, 249, 0.7)'}" stroke-width="1.5" />
        ${woodGrain}

        <g class="mlyn-track-highlight" transform="translate(0, 1.2)">${trackGeometry}</g>
        <g class="mlyn-track">${trackGeometry}</g>
        ${highlightMillLines.join('')}
        ${holesHtml.join('')}
        ${piecesHtml.join('')}
        <g class="mlyn-anim-layer" aria-hidden="true"></g>
        ${hitsHtml.join('')}
      </svg>
    `;
  }

  function renderTray(player) {
    const cfg = THEME_CONFIG[boardTheme] || THEME_CONFIG.walnut;
    const swatch = player === 1 ? cfg.p1Swatch : cfg.p2Swatch;
    const isActive = !state.winner && state.currentPlayer === player;
    const inHand = state.inHand[player];
    const onBoard = countPieces(state.board, player);
    const phase = getPlayerPhase(state, player);

    const dotsHtml = inHand > 0
      ? `<div class="mlyn-tray-dots" aria-label="V ruke: ${inHand}">${Array.from({ length: PIECES_PER_PLAYER }, (_, i) => `
          <span class="mlyn-tray-dot ${i < inHand ? 'filled' : 'used'}" style="${i < inHand ? `background:${swatch}` : ''}"></span>
        `).join('')}</div>`
      : `<div class="mlyn-tray-phase">${phase === 'flying' ? 'Skákanie (3 kolíky)' : `Na doske: ${onBoard}`}</div>`;

    return `
      <div class="mlyn-tray ${isActive ? 'active' : ''}">
        <div class="mlyn-tray-head">
          <span class="mlyn-swatch" style="background:${swatch}"></span>
          <span class="mlyn-tray-name">${state.playerCount === 1 ? (player === state.humanPlayer ? 'Ty' : BOT_LABELS[state.botDifficulty]) : `Hráč ${player}`}</span>
          <span class="mlyn-tray-count">${inHand > 0 ? `${inHand} v ruke` : `${onBoard} ks`}</span>
        </div>
        ${dotsHtml}
      </div>
    `;
  }

  function buildStatus() {
    const cfg = THEME_CONFIG[boardTheme] || THEME_CONFIG.walnut;

    if (state.winner) {
      const swatch = state.winner === 1 ? cfg.p1Swatch : cfg.p2Swatch;
      const reason = state.winReason === 'blocked'
        ? 'Súper nemá žiadny voľný ťah.'
        : 'Súperovi ostali menej než 3 kolíky.';
      const headline = state.playerCount === 1 && state.winner === state.humanPlayer
        ? 'Výborne, vyhral si!'
        : `Vyhráva ${getPlayerLabel(state.winner)}!`;
      return {
        cls: 'win',
        swatch,
        text: headline,
        right: reason
      };
    }

    const swatch = state.currentPlayer === 1 ? cfg.p1Swatch : cfg.p2Swatch;

    if (isBotTurn()) {
      return {
        cls: '',
        swatch,
        text: state.pendingCapture
          ? `${BOT_LABELS[state.botDifficulty]} uzavrel mlyn…`
          : `${BOT_LABELS[state.botDifficulty]} premýšľa…`,
        right: ''
      };
    }

    if (state.pendingCapture) {
      return {
        cls: 'soft-end',
        swatch,
        text: 'Mlyn! Vyber súperov kolík na odobratie',
        right: ''
      };
    }

    const phase = getPlayerPhase(state, state.currentPlayer);
    let actionHint = 'Polož kolík';
    if (phase === 'moving') actionHint = selectedNode !== null ? 'Vyber susedné voľné pole' : 'Vyber a presuň kolík';
    else if (phase === 'flying') actionHint = selectedNode !== null ? 'Vyber ľubovoľné voľné pole' : 'Skákanie (3 kolíky)';

    const who = state.playerCount === 1 ? '' : `${getPlayerLabel(state.currentPlayer)}: `;
    return {
      cls: '',
      swatch,
      text: `${who}${actionHint}`,
      right: phase === 'placing' ? '1. fáza' : phase === 'flying' ? '3. fáza' : '2. fáza'
    };
  }

  function render({ hiddenPieceIdx = -1 } = {}) {
    const cfg = THEME_CONFIG[boardTheme] || THEME_CONFIG.walnut;
    const status = buildStatus();
    const undoAllowed = canUndo(state) && !isBotTurn();

    const botControlsHtml = state.playerCount === 1
      ? `
        <div class="controls-grid" style="margin-top:8px;">
          <span class="control-label">Súper:</span>
          <div class="pill-group" role="group" aria-label="Obtiažnosť bota">
            ${['turtle', 'fox', 'owl'].map((diff) => `
              <button type="button" class="pill-btn ${state.botDifficulty === diff ? 'active' : ''}" data-bot="${diff}">
                ${BOT_LABELS[diff]}
              </button>
            `).join('')}
          </div>
          <div class="pill-group" role="group" aria-label="Tvoja farba kolíkov">
            <button type="button" class="pill-btn ${state.humanPlayer === 1 ? 'active' : ''}" data-color="1">
              <span class="mlyn-mini-swatch" style="background:${cfg.p1Swatch}"></span>${cfg.p1Name}
            </button>
            <button type="button" class="pill-btn ${state.humanPlayer === 2 ? 'active' : ''}" data-color="2">
              <span class="mlyn-mini-swatch" style="background:${cfg.p2Swatch}"></span>${cfg.p2Name}
            </button>
          </div>
        </div>
      `
      : '';

    const rulesModalHtml = showRulesModal
      ? `
        <div id="mlyn-rules-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mlyn-rules-title">
          <div class="modal-card">
            <h2 id="mlyn-rules-title" class="modal-title">Pravidlá hry Mlyn</h2>
            <ol class="mlyn-rules-list">
              <li><strong>Kladenie (9 kolíkov):</strong> Hráči striedavo kladú svojich 9 kolíkov na voľné dierky.</li>
              <li><strong>Posúvanie:</strong> Po položení všetkých kolíkov posúvaš vlastný kolík po čiare na susedné voľné pole.</li>
              <li><strong>Skákanie a mlyn:</strong> Keď spojíš <strong>3 kolíky v rade (Mlyn)</strong>, odoberieš 1 súperov kolík (kolíky v uzavretom mlyne sú chránené, kým má súper iné voľné). Pri <strong>3 zostávajúcich kolíkoch</strong> môžeš skákať na ľubovoľné voľné pole (ak je zapnuté). Vyhráš, keď súperovi ostanú menej než 3 kolíky alebo nemá voľný ťah.</li>
            </ol>
            <div class="modal-actions center">
              <button type="button" id="mlyn-close-rules" class="btn btn-primary">Rozumiem</button>
            </div>
          </div>
        </div>
      `
      : '';

    container.innerHTML = `
      <section class="panel">
        <div class="controls-grid">
          <div class="pill-group" role="group" aria-label="Počet hráčov">
            <button type="button" class="pill-btn ${state.playerCount === 1 ? 'active' : ''}" data-players="1">1 hráč</button>
            <button type="button" class="pill-btn ${state.playerCount === 2 ? 'active' : ''}" data-players="2">2 hráči</button>
          </div>
          <div class="pill-group" role="group" aria-label="Vzhľad dosky">
            <button type="button" class="pill-btn ${boardTheme === 'walnut' ? 'active' : ''}" data-theme="walnut">Tmavý orech</button>
            <button type="button" class="pill-btn ${boardTheme === 'light' ? 'active' : ''}" data-theme="light">Svetlý</button>
          </div>
          <div class="pill-group" role="group" aria-label="Skákanie pri 3 kolíkoch">
            <button type="button" class="pill-btn ${state.allowFlying ? 'active' : ''}" data-flying="1">Skákanie: Zap</button>
            <button type="button" class="pill-btn ${!state.allowFlying ? 'active' : ''}" data-flying="0">Vyp</button>
          </div>
        </div>
        ${botControlsHtml}
      </section>

      <div class="mlyn-trays">
        ${renderTray(1)}
        ${renderTray(2)}
      </div>

      <div class="status-banner ${status.cls}">
        <span class="status-left">
          <span class="mlyn-status-swatch" style="background:${status.swatch}"></span>
          <span>${status.text}</span>
        </span>
        ${status.right ? `<span class="control-label">${status.right}</span>` : ''}
      </div>

      <div class="mlyn-board-wrap">
        ${buildBoardSvg(hiddenPieceIdx)}
      </div>

      <div class="action-bar">
        <button type="button" class="btn btn-secondary" id="mlyn-undo" ${undoAllowed ? '' : 'disabled'}>
          ${svgIcon('undo')}
          <span>Krok späť</span>
        </button>
        <button type="button" class="btn btn-primary" id="mlyn-restart">
          ${svgIcon('refresh')}
          <span>Nová hra</span>
        </button>
        <button type="button" class="btn btn-secondary" id="mlyn-rules-btn">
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

    container.querySelectorAll('[data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        startNewGame({ humanPlayer: Number(btn.dataset.color) });
      });
    });

    container.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        const pendingDone = flushActiveAnimation();
        boardTheme = btn.dataset.theme === 'light' ? 'light' : 'walnut';
        persist();
        render();
        if (pendingDone) pendingDone();
      });
    });

    container.querySelectorAll('[data-flying]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSoftClick();
        const nextFlying = btn.dataset.flying === '1';
        if (nextFlying !== state.allowFlying) {
          const pendingDone = flushActiveAnimation();
          state = { ...state, allowFlying: nextFlying };
          selectedNode = null;
          persist();
          render();
          if (pendingDone) pendingDone();
        }
      });
    });

    container.querySelectorAll('[data-node]').forEach((el) => {
      const idx = Number(el.dataset.node);
      el.addEventListener('click', () => handleNodeClick(idx));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleNodeClick(idx);
        }
      });
    });

    document.getElementById('mlyn-undo')?.addEventListener('click', () => {
      cancelPendingWork();
      playSoftClick();
      state = undoMove(state);
      selectedNode = null;
      lastMove = null;
      completionNotified = Boolean(state.winner);
      persist();
      render();
    });

    document.getElementById('mlyn-restart')?.addEventListener('click', () => {
      playSoftClick();
      startNewGame();
    });

    document.getElementById('mlyn-rules-btn')?.addEventListener('click', () => {
      playSoftClick();
      const pendingDone = flushActiveAnimation();
      showRulesModal = true;
      render();
      if (pendingDone) pendingDone();
    });

    document.getElementById('mlyn-close-rules')?.addEventListener('click', () => {
      playSoftClick();
      const pendingDone = flushActiveAnimation();
      showRulesModal = false;
      render();
      if (pendingDone) pendingDone();
    });

    const rulesBackdrop = document.getElementById('mlyn-rules-modal');
    if (rulesBackdrop) {
      rulesBackdrop.addEventListener('click', (e) => {
        if (e.target === rulesBackdrop) {
          const pendingDone = flushActiveAnimation();
          showRulesModal = false;
          render();
          if (pendingDone) pendingDone();
        }
      });
    }
  }

  render();
  scheduleBotIfNeeded();

  return () => {
    cancelPendingWork();
  };
}
