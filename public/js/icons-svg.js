const SHAPES = {
  leaf: '<path d="M19 5C11 5 6 10 5 19c9-1 14-6 14-14Z" fill="currentColor"/><path d="M7 17l7-7" stroke="var(--svg-cut, #FFFDF9)" stroke-width="1.8" stroke-linecap="round"/>',
  star: '<path d="M12 2.8l2.5 5.6 6.1.6-4.6 4.1 1.4 6-5.4-3.2-5.4 3.2 1.4-6-4.6-4.1 6.1-.6L12 2.8Z" fill="currentColor"/>',
  moon: '<path d="M15.8 4.4A7.8 7.8 0 1 0 19.6 16a6.4 6.4 0 0 1-3.8-11.6Z" fill="currentColor"/>',
  flower: '<circle cx="12" cy="7.2" r="3.2" fill="currentColor"/><circle cx="16.6" cy="10.5" r="3.2" fill="currentColor"/><circle cx="14.8" cy="15.8" r="3.2" fill="currentColor"/><circle cx="9.2" cy="15.8" r="3.2" fill="currentColor"/><circle cx="7.4" cy="10.5" r="3.2" fill="currentColor"/><circle cx="12" cy="12" r="2.3" fill="var(--svg-cut, #FFFDF9)"/>',
  sun: '<circle cx="12" cy="12" r="4.6" fill="currentColor"/><g stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><line x1="12" y1="3" x2="12" y2="5.3"/><line x1="12" y1="18.7" x2="12" y2="21"/><line x1="3" y1="12" x2="5.3" y2="12"/><line x1="18.7" y1="12" x2="21" y2="12"/><line x1="5.6" y1="5.6" x2="7.2" y2="7.2"/><line x1="16.8" y1="16.8" x2="18.4" y2="18.4"/><line x1="18.4" y1="5.6" x2="16.8" y2="7.2"/><line x1="7.2" y1="16.8" x2="5.6" y2="18.4"/></g>',
  drop: '<path d="M12 3.2C8.6 7.8 6.2 10.9 6.2 14a5.8 5.8 0 1 0 11.6 0c0-3.1-2.4-6.2-5.8-10.8Z" fill="currentColor"/>',
  x: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  o: '<circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="3.2"/>',
  triangle: '<path d="M12 4.4L20 18.6H4L12 4.4Z" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/>',
  dot: '<circle cx="12" cy="12" r="3.8" fill="currentColor"/>',
  circle: '<circle cx="12" cy="12" r="5.8" fill="none" stroke="currentColor" stroke-width="2.5"/>',
  triangleSolid: '<path d="M12 5.4L19 17.6H5L12 5.4Z" fill="currentColor"/>',
  square: '<rect x="6.2" y="6.2" width="11.6" height="11.6" rx="2.2" fill="currentColor"/>',
  diamond: '<path d="M12 4.5L19.5 12L12 19.5L4.5 12L12 4.5Z" fill="currentColor"/>',
  cross: '<path d="M12 5.5v13M5.5 12h13" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  soundOn: '<path d="M5 9.5h3.5L13 5.5v13l-4.5-4H5v-5Z" fill="currentColor"/><path d="M16.2 8.8a4.8 4.8 0 0 1 0 6.4M18.8 6.4a8.2 8.2 0 0 1 0 11.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  soundOff: '<path d="M5 9.5h3.5L13 5.5v13l-4.5-4H5v-5Z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  settings: '<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.9 5.9l1.6 1.6M16.5 16.5l1.6 1.6M18.1 5.9l-1.6 1.6M7.5 16.5l-1.6 1.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
  undo: '<path d="M9 7L4.5 11.5 9 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 11.5H14a4.5 4.5 0 1 1 0 9h-2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  hint: '<path d="M12 4a5.5 5.5 0 0 0-3.2 10c.6.5 1 1.2 1.1 2h4.2c.1-.8.5-1.5 1.1-2A5.5 5.5 0 0 0 12 4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.8 19h4.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  erase: '<path d="M15.5 5.5l4 4-8.5 8.5H6.5l-2-2 11-10.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M11 18h8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  refresh: '<path d="M18.5 8.5A7 7 0 1 0 19 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M18.5 4.5v4.5H14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  install: '<path d="M12 4v10M8 10.5l4 4 4-4M5 18.5h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  eye: '<path d="M2.8 12S6.4 6.5 12 6.5 21.2 12 21.2 12 17.6 17.5 12 17.5 2.8 12 2.8 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/>',
  mlyn: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="7.5" y="7.5" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/>',
  dots: '<rect x="6" y="6" width="6" height="6" rx="1" fill="currentColor" opacity="0.26"/><path d="M6 6h6v6H6zM12 12h6v6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="6" r="1.8" fill="currentColor"/><circle cx="12" cy="6" r="1.8" fill="currentColor"/><circle cx="18" cy="6" r="1.8" fill="currentColor"/><circle cx="6" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="18" cy="12" r="1.8" fill="currentColor"/><circle cx="6" cy="18" r="1.8" fill="currentColor"/><circle cx="12" cy="18" r="1.8" fill="currentColor"/><circle cx="18" cy="18" r="1.8" fill="currentColor"/>',
  mancala: '<rect x="2.5" y="5.5" width="19" height="13" rx="6.5" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="4.5" y="8" width="2.8" height="8" rx="1.4" fill="currentColor" opacity="0.32"/><rect x="16.7" y="8" width="2.8" height="8" rx="1.4" fill="currentColor" opacity="0.32"/><circle cx="9.8" cy="9.6" r="1.4" fill="currentColor"/><circle cx="12" cy="9.6" r="1.4" fill="currentColor"/><circle cx="14.2" cy="9.6" r="1.4" fill="currentColor"/><circle cx="9.8" cy="14.4" r="1.4" fill="currentColor"/><circle cx="12" cy="14.4" r="1.4" fill="currentColor"/><circle cx="14.2" cy="14.4" r="1.4" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.7 1.1c0 1.4-2.3 1.8-2.3 3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.1" fill="currentColor"/>'
};

export function svgIcon(name, className = '') {
  const inner = SHAPES[name] || SHAPES.dot;
  const cls = className ? ` class="${className}"` : '';
  return `<svg viewBox="0 0 24 24" aria-hidden="true"${cls}>${inner}</svg>`;
}

export const LOGIK_COLORS = [
  { id: 0, name: 'Terakota', hex: '#C96B4B', symbol: 'dot', ink: '#FFFDF9' },
  { id: 1, name: 'Šalvia', hex: '#5E856B', symbol: 'circle', ink: '#FFFDF9' },
  { id: 2, name: 'Horčica', hex: '#D49B38', symbol: 'triangleSolid', ink: '#FFFDF9' },
  { id: 3, name: 'Modrá', hex: '#5B7E9E', symbol: 'square', ink: '#FFFDF9' },
  { id: 4, name: 'Slivka', hex: '#88617F', symbol: 'star', ink: '#FFFDF9' },
  { id: 5, name: 'Okrová', hex: '#B88442', symbol: 'diamond', ink: '#FFFDF9' },
  { id: 6, name: 'Škorica', hex: '#8F5841', symbol: 'leaf', ink: '#FFFDF9' },
  { id: 7, name: 'Petrolová', hex: '#3D7678', symbol: 'cross', ink: '#FFFDF9' }
];

export const SUDOKU_SYMBOLS = [
  { value: 1, name: 'Lístok', icon: 'leaf', color: '#5E856B' },
  { value: 2, name: 'Slnko', icon: 'sun', color: '#D49B38' },
  { value: 3, name: 'Kvapka', icon: 'drop', color: '#5B7E9E' },
  { value: 4, name: 'Hviezda', icon: 'star', color: '#C96B4B' },
  { value: 5, name: 'Kvet', icon: 'flower', color: '#88617F' },
  { value: 6, name: 'Mesiac', icon: 'moon', color: '#3D7678' }
];

export const TTT_THEMES = {
  nature: [
    { player: 1, name: 'Lístok', icon: 'leaf', color: '#5E856B' },
    { player: 2, name: 'Hviezda', icon: 'star', color: '#C96B4B' },
    { player: 3, name: 'Mesiac', icon: 'moon', color: '#5B7E9E' }
  ],
  classic: [
    { player: 1, name: 'X', icon: 'x', color: '#5E856B' },
    { player: 2, name: 'O', icon: 'o', color: '#C96B4B' },
    { player: 3, name: 'Trojuholník', icon: 'triangle', color: '#5B7E9E' }
  ]
};
