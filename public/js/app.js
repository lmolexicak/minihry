import { svgIcon } from './icons-svg.js';
import { playSoftClick, setSoundEnabled } from './sound.js';
import {
  incrementGameStat,
  loadSettings,
  loadStats,
  resetAllProgress,
  saveSettings
} from './storage.js';
import { mountTicTacToe } from './games/tictactoe-ui.js';
import { mountLogik } from './games/logik-ui.js';
import { mountSudoku } from './games/sudoku-ui.js';
import { mountMlyn } from './games/mlyn-ui.js';
import { mountDots } from './games/dots-ui.js';
import { mountMancala } from './games/mancala-ui.js';

const GAMES = [
  {
    id: 'tictactoe',
    title: 'Piškvorky+',
    desc: 'Dosky 3×3, 5×5 aj 7×7. Proti Korytnačke, Líške či Sove alebo pre 2–3 hráčov.',
    icon: 'leaf',
    badgeClass: 'badge-ttt',
    mount: mountTicTacToe
  },
  {
    id: 'logik',
    title: 'Logik — Tajný kód',
    desc: 'Uhádni farebný kód (3, 4 alebo 5 pozícií). Pre 1 hráča aj pre 2 hráčov s podaním mobilu.',
    icon: 'star',
    badgeClass: 'badge-logik',
    mount: mountLogik
  },
  {
    id: 'sudoku',
    title: 'Mini Sudoku',
    desc: 'Pokojné 4×4 a 6×6 mriežky s číslami alebo obrázkami a vždy jediným riešením.',
    icon: 'sun',
    badgeClass: 'badge-sudoku',
    mount: mountSudoku
  },
  {
    id: 'mlyn',
    title: 'Mlyn',
    desc: 'Klasická dosková hra s 9 kolíkmi, tvorbou mlynov a skákaním. Proti botovi aj pre 2 hráčov.',
    icon: 'mlyn',
    badgeClass: 'badge-mlyn',
    mount: mountMlyn
  },
  {
    id: 'dots',
    title: 'Bodky a štvorčeky',
    desc: 'Spájaj susedné bodky a uzatváraj štvorčeky na ploche 4×4 alebo 6×6. Proti botovi aj pre 2 hráčov.',
    icon: 'dots',
    badgeClass: 'badge-dots',
    mount: mountDots
  },
  {
    id: 'mancala',
    title: 'Mankala',
    desc: 'Tradičná strategická hra s rozosievaním kamienkov, extra ťahmi a zajatím. Proti botovi aj pre 2 hráčov.',
    icon: 'mancala',
    badgeClass: 'badge-mancala',
    mount: mountMancala
  }
];

let settings = loadSettings();
setSoundEnabled(settings.soundEnabled);

let activeView = 'menu';
let unmountCurrent = null;
let deferredInstallPrompt = null;

const mainEl = document.getElementById('app-main');
const titleEl = document.getElementById('header-title');
const btnBack = document.getElementById('btn-back');
const btnTheme = document.getElementById('btn-theme');
const btnSound = document.getElementById('btn-sound');
const btnSettings = document.getElementById('btn-settings');
const metaThemeColor = document.querySelector('meta[name="theme-color"]');

const modalSettings = document.getElementById('modal-settings');
const optDarkMode = document.getElementById('opt-dark-mode');
const optSound = document.getElementById('opt-sound');
const optEyeBreak = document.getElementById('opt-eye-break');
const optEyeIntervalRow = document.getElementById('opt-eye-interval-row');
const optEyeInterval = document.getElementById('opt-eye-interval');
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnResetProgress = document.getElementById('btn-reset-progress');

const modalEyeBreak = document.getElementById('modal-eye-break');
const eyeBreakIcon = document.getElementById('eye-break-icon');
const btnCloseEyeBreak = document.getElementById('btn-close-eye-break');

btnBack.innerHTML = svgIcon('back');
btnSettings.innerHTML = svgIcon('settings');
eyeBreakIcon.innerHTML = svgIcon('eye');

function applyTheme() {
  const isDark = settings.theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', isDark ? '#1E1A17' : '#F7F3EB');
  }
  if (btnTheme) {
    btnTheme.innerHTML = svgIcon(isDark ? 'sun' : 'moon');
    btnTheme.setAttribute('aria-pressed', String(isDark));
    btnTheme.setAttribute('aria-label', isDark ? 'Prepnúť na svetlý režim' : 'Prepnúť na tmavý režim');
  }
}

function renderSoundButton() {
  btnSound.innerHTML = svgIcon(settings.soundEnabled ? 'soundOn' : 'soundOff');
  btnSound.classList.toggle('muted', !settings.soundEnabled);
  btnSound.setAttribute('aria-pressed', String(settings.soundEnabled));
}

function syncSettingsUI() {
  if (optDarkMode) optDarkMode.checked = settings.theme === 'dark';
  optSound.checked = settings.soundEnabled;
  optEyeBreak.checked = settings.eyeBreakEnabled;
  optEyeInterval.value = String(settings.eyeBreakInterval || 5);
  optEyeIntervalRow.classList.toggle('hidden', !settings.eyeBreakEnabled);
  applyTheme();
  renderSoundButton();
}

function notifyGameCompleted(gameId) {
  incrementGameStat(gameId);
  if (!settings.eyeBreakEnabled) return;

  settings.gamesSinceBreak = (settings.gamesSinceBreak || 0) + 1;
  const limit = Number(settings.eyeBreakInterval) || 5;
  if (settings.gamesSinceBreak >= limit) {
    settings.gamesSinceBreak = 0;
    saveSettings(settings);
    setTimeout(() => {
      modalEyeBreak.classList.remove('hidden');
    }, 600);
  } else {
    saveSettings(settings);
  }
}

function renderMenu() {
  const stats = loadStats();
  titleEl.textContent = 'Minihry';
  btnBack.classList.add('hidden');

  const cardsHtml = GAMES.map((game) => {
    const count = stats[game.id] || 0;
    const meta = count > 0
      ? `<div class="game-card-meta">Odohraných partií: ${count}</div>`
      : '';
    return `
      <button type="button" class="game-card" data-open-game="${game.id}">
        <span class="game-card-badge ${game.badgeClass}">${svgIcon(game.icon)}</span>
        <span class="game-card-body">
          <h2 class="game-card-title">${game.title}</h2>
          <p class="game-card-desc">${game.desc}</p>
          ${meta}
        </span>
      </button>
    `;
  }).join('');

  const installHtml = deferredInstallPrompt
    ? `
      <div class="install-banner">
        <button type="button" id="btn-install-pwa" class="btn btn-secondary btn-sm">
          ${svgIcon('install')}
          <span>Nainštalovať na plochu</span>
        </button>
      </div>
    `
    : '';

  mainEl.innerHTML = `
    <section class="menu-intro">
      <p>Pokojný herný kufrík bez reklám a bez internetu. Vyber si hru a hraj vlastným tempom.</p>
    </section>
    <section class="game-cards" aria-label="Zoznam hier">
      ${cardsHtml}
    </section>
    ${installHtml}
  `;

  mainEl.querySelectorAll('[data-open-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playSoftClick();
      openView(btn.dataset.openGame);
    });
  });

  const installBtn = document.getElementById('btn-install-pwa');
  if (installBtn && deferredInstallPrompt) {
    installBtn.addEventListener('click', async () => {
      playSoftClick();
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (activeView === 'menu') renderMenu();
    });
  }
}

function openView(viewId, updateHash = true) {
  if (unmountCurrent) {
    unmountCurrent();
    unmountCurrent = null;
  }

  const game = GAMES.find((g) => g.id === viewId);
  if (!game) {
    activeView = 'menu';
    if (updateHash && location.hash !== '#menu' && location.hash !== '') {
      history.replaceState(null, '', '#menu');
    }
    renderMenu();
    return;
  }

  activeView = game.id;
  if (updateHash && location.hash !== `#${game.id}`) {
    history.pushState(null, '', `#${game.id}`);
  }
  titleEl.textContent = game.title;
  btnBack.classList.remove('hidden');
  mainEl.innerHTML = '';

  unmountCurrent = game.mount(mainEl, {
    onGameCompleted: () => notifyGameCompleted(game.id)
  });
}

btnBack.addEventListener('click', () => {
  playSoftClick();
  openView('menu');
});

btnTheme?.addEventListener('click', () => {
  settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
  saveSettings(settings);
  syncSettingsUI();
  playSoftClick();
});

btnSound.addEventListener('click', () => {
  settings.soundEnabled = !settings.soundEnabled;
  setSoundEnabled(settings.soundEnabled);
  saveSettings(settings);
  syncSettingsUI();
  if (settings.soundEnabled) playSoftClick();
});

btnSettings.addEventListener('click', () => {
  playSoftClick();
  syncSettingsUI();
  modalSettings.classList.remove('hidden');
});

btnCloseSettings.addEventListener('click', () => {
  playSoftClick();
  modalSettings.classList.add('hidden');
});

modalSettings.addEventListener('click', (e) => {
  if (e.target === modalSettings) {
    modalSettings.classList.add('hidden');
  }
});

optDarkMode?.addEventListener('change', () => {
  settings.theme = optDarkMode.checked ? 'dark' : 'light';
  saveSettings(settings);
  applyTheme();
  playSoftClick();
});

optSound.addEventListener('change', () => {
  settings.soundEnabled = optSound.checked;
  setSoundEnabled(settings.soundEnabled);
  saveSettings(settings);
  renderSoundButton();
  if (settings.soundEnabled) playSoftClick();
});

optEyeBreak.addEventListener('change', () => {
  settings.eyeBreakEnabled = optEyeBreak.checked;
  settings.gamesSinceBreak = 0;
  saveSettings(settings);
  optEyeIntervalRow.classList.toggle('hidden', !settings.eyeBreakEnabled);
  playSoftClick();
});

optEyeInterval.addEventListener('change', () => {
  settings.eyeBreakInterval = Number(optEyeInterval.value) || 5;
  settings.gamesSinceBreak = 0;
  saveSettings(settings);
  playSoftClick();
});

btnResetProgress.addEventListener('click', () => {
  resetAllProgress();
  playSoftClick();
  modalSettings.classList.add('hidden');
  openView(activeView, false);
});

btnCloseEyeBreak.addEventListener('click', () => {
  playSoftClick();
  modalEyeBreak.classList.add('hidden');
});

window.addEventListener('hashchange', () => {
  const target = location.hash.replace(/^#/, '') || 'menu';
  if (target !== activeView) {
    openView(target, false);
  }
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (activeView === 'menu') renderMenu();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (activeView === 'menu') renderMenu();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

syncSettingsUI();
const initialView = location.hash.replace(/^#/, '') || 'menu';
openView(initialView, false);
