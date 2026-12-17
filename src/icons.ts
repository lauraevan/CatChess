// Hand-drawn SVG icons for the sidebar and stats (24×24, coloured with currentColor).
const svg = (body: string, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  /** A house with cat ears on the roof. */
  home: svg(
    `<path fill="currentColor" d="M4.2 3.4l2.9 2.3L11.3 2.4a1.1 1.1 0 0 1 1.4 0l4.2 3.3 2.9-2.3c.4-.3.9 0 .9.4V9l1.5 1.2c.7.6.3 1.8-.6 1.8H20v8a1.5 1.5 0 0 1-1.5 1.5H15v-5.2a1.5 1.5 0 0 0-1.5-1.5h-3A1.5 1.5 0 0 0 9 16.3v5.2H5.5A1.5 1.5 0 0 1 4 20v-8h-1.6c-.9 0-1.3-1.2-.6-1.8L3.3 9V3.8c0-.4.5-.7.9-.4z"/>` +
      `<circle cx="10" cy="10.6" r="1" fill="var(--icon-eye, #262421)"/><circle cx="14" cy="10.6" r="1" fill="var(--icon-eye, #262421)"/>`,
  ),
  /** A pawn with cat ears. */
  play: svg(
    `<path fill="currentColor" d="M8.2 2.6l1.9 2.3a4.4 4.4 0 0 1 3.8 0l1.9-2.3c.3-.4.9-.2.9.3l-.1 3.6A4.3 4.3 0 0 1 16.3 9a4.3 4.3 0 0 1-1.6 3.3l1 3.2H8.3l1-3.2A4.3 4.3 0 0 1 7.7 9c0-1 .3-1.9.9-2.6l-.1-3.5c0-.5.5-.7.8-.3zM7 17h10a1 1 0 0 1 1 1v.6c0 .3.2.6.5.7l.5.3c.6.4.6 1.4-.2 1.4H5.2c-.8 0-.8-1-.2-1.4l.5-.3c.3-.1.5-.4.5-.7V18a1 1 0 0 1 1-1z"/>` +
      `<circle cx="10.6" cy="8.8" r=".9" fill="var(--icon-eye, #262421)"/><circle cx="13.4" cy="8.8" r=".9" fill="var(--icon-eye, #262421)"/>`,
  ),
  /** A clock with a paw print for a face. */
  history: svg(
    `<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 3.5V8h4.5"/>` +
      `<g fill="currentColor"><ellipse cx="12" cy="14.2" rx="2.6" ry="2.1"/><circle cx="9.1" cy="11" r="1.1"/><circle cx="11" cy="9.3" r="1.1"/><circle cx="13" cy="9.3" r="1.1"/><circle cx="14.9" cy="11" r="1.1"/></g>`,
  ),
  /** Rising bars with a star on top. */
  stats: svg(
    `<g fill="currentColor"><rect x="3" y="13" width="4.2" height="8" rx="1.2"/><rect x="9.9" y="9" width="4.2" height="12" rx="1.2"/><rect x="16.8" y="11" width="4.2" height="10" rx="1.2"/></g>` +
      `<path fill="currentColor" d="M12 1.6l1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 7.6 9.6 8.8l.5-2.6-1.9-1.8 2.6-.4z"/>`,
  ),
  /** A gear. */
  settings: svg(
    `<path fill="currentColor" fill-rule="evenodd" d="M10.3 2h3.4l.5 2.6c.6.2 1.2.5 1.7.9l2.5-.9 1.7 2.9-2 1.7a7 7 0 0 1 0 1.9l2 1.7-1.7 2.9-2.5-.9c-.5.4-1.1.7-1.7.9l-.5 2.6h-3.4l-.5-2.6a7 7 0 0 1-1.7-.9l-2.5.9-1.7-2.9 2-1.7a7 7 0 0 1 0-1.9l-2-1.7 1.7-2.9 2.5.9c.5-.4 1.1-.7 1.7-.9zM12 8.2a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z" transform="translate(0 1)"/>`,
  ),
  /** A trophy. */
  trophy: svg(
    `<path fill="currentColor" d="M7 3h10v2h3a1 1 0 0 1 1 1c0 3.2-2 5.4-4.7 5.9A5.6 5.6 0 0 1 13 15v2.2h2.5c.8 0 1.5.7 1.5 1.5V21H7v-2.3c0-.8.7-1.5 1.5-1.5H11V15a5.6 5.6 0 0 1-3.3-3.1C5 11.4 3 9.2 3 6a1 1 0 0 1 1-1h3zm10 4v2.7c1.1-.5 1.8-1.4 2-2.7zM5 7c.2 1.3.9 2.2 2 2.7V7z"/>`,
  ),
  /** A flame. */
  fire: svg(
    `<path fill="currentColor" d="M12.6 2.2c.3 2.6 1.6 4 3 5.4C17.2 9.2 19 11 19 14.3A7 7 0 0 1 5 14.3c0-2.4 1.2-4 2.6-5.2.4-.3 1 0 1 .5 0 1.2.4 2.2 1.3 2.9.2-3.5 1.3-6.6 2.7-10.3zm-.6 11.6c-.6 1-1.8 1.8-1.8 3.4a1.8 1.8 0 0 0 3.6 0c0-1.3-.9-2.3-1.8-3.4z"/>`,
  ),
  /** A star. */
  star: svg(`<path fill="currentColor" d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"/>`),
  /** A target. */
  target: svg(
    `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>`,
  ),
  /** A paw print. */
  paw: svg(
    `<g fill="currentColor"><path d="M12 11.2c2.6 0 5.6 3.3 5.6 6 0 1.6-1.2 2.6-2.7 2.6-1.1 0-1.9-.6-2.9-.6s-1.8.6-2.9.6c-1.5 0-2.7-1-2.7-2.6 0-2.7 3-6 5.6-6z"/><ellipse cx="5.2" cy="10.4" rx="1.9" ry="2.4" transform="rotate(-18 5.2 10.4)"/><ellipse cx="9" cy="6" rx="2" ry="2.6" transform="rotate(-6 9 6)"/><ellipse cx="15" cy="6" rx="2" ry="2.6" transform="rotate(6 15 6)"/><ellipse cx="18.8" cy="10.4" rx="1.9" ry="2.4" transform="rotate(18 18.8 10.4)"/></g>`,
  ),
  /** The logo: a cat's head wearing a king's crown. */
  logo: svg(
    `<path fill="#e9b649" d="M8 3.2l1.6 1.6L12 2.6l2.4 2.2L16 3.2l.6 3H7.4z"/>` +
      `<path fill="currentColor" d="M5.2 7.4l3.3 2.2a9 9 0 0 1 7 0l3.3-2.2c.4-.3.9 0 .9.5v5.2c.2.6.3 1.2.3 1.9 0 4-3.6 6.8-8 6.8s-8-2.8-8-6.8c0-.7.1-1.3.3-1.9V7.9c0-.5.5-.8.9-.5z"/>` +
      `<g fill="#262421"><ellipse cx="9.2" cy="14" rx="1.1" ry="1.5"/><ellipse cx="14.8" cy="14" rx="1.1" ry="1.5"/><path d="M11.1 16.6h1.8l-.9 1z"/></g>`,
    'logo-icon',
  ),
  /** A padlock. */
  lock: svg(
    `<path fill="currentColor" d="M12 2a5 5 0 0 1 5 5v3h.5c1 0 1.5.6 1.5 1.5v8c0 1-.6 1.5-1.5 1.5h-11c-1 0-1.5-.6-1.5-1.5v-8c0-1 .6-1.5 1.5-1.5H7V7a5 5 0 0 1 5-5zm0 2.2A2.8 2.8 0 0 0 9.2 7v3h5.6V7A2.8 2.8 0 0 0 12 4.2zm0 9.3a1.6 1.6 0 0 0-.8 3v1.6h1.6v-1.6a1.6 1.6 0 0 0-.8-3z"/>`,
  ),
  /** A crown. */
  crown: svg(
    `<path fill="currentColor" d="M3 7.5l4.6 3.6L12 4l4.4 7.1L21 7.5 19.3 18H4.7zM5 19.5h14V21H5z"/>`,
  ),
  /** The player: a head and shoulders. */
  you: svg(
    `<circle cx="12" cy="8.2" r="4.2" fill="currentColor"/><path fill="currentColor" d="M4 21c0-4.3 3.6-7.3 8-7.3s8 3 8 7.3z"/>`,
  ),
  /** Two arrows, up and down. */
  flip: svg(
    `<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"/>`,
  ),
  /** A flag on a pole. */
  flag: svg(
    `<path fill="currentColor" d="M5 2.5c.6 0 1 .4 1 1V4h11.6c.8 0 1.2.9.7 1.5L16 8.6l2.3 3.1c.5.6 0 1.5-.7 1.5H6v8.3a1 1 0 0 1-2 0V3.5c0-.6.4-1 1-1z"/>`,
  ),
  /** A graduation cap. */
  cap: svg(
    `<path fill="currentColor" d="M12 3.5 1.8 8.6 12 13.7l8.2-4.1V15h2V8.6z"/><path fill="currentColor" d="M5.5 12.3v3.9c0 1.9 2.9 3.8 6.5 3.8s6.5-1.9 6.5-3.8v-3.9L12 15.6z"/>`,
  ),
  /** A light bulb. */
  bulb: svg(
    `<path fill="currentColor" d="M12 2.5a7 7 0 0 1 4.2 12.6c-.7.5-1.2 1.3-1.2 2.2v.2H9v-.2c0-.9-.5-1.7-1.2-2.2A7 7 0 0 1 12 2.5zM9 19h6v.8a2.2 2.2 0 0 1-2.2 2.2h-1.6A2.2 2.2 0 0 1 9 19.8z"/>`,
  ),
  /** A speaker with sound waves. */
  sound: svg(
    `<path fill="currentColor" d="M4 9.2h3.3L12 5v14l-4.7-4.2H4a1 1 0 0 1-1-1V10.2a1 1 0 0 1 1-1z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 9a4 4 0 0 1 0 6M18.2 6.5a7.6 7.6 0 0 1 0 11"/>`,
  ),
  /** A pencil. */
  edit: svg(
    `<path fill="currentColor" d="M15.6 3.6a2 2 0 0 1 2.8 0l2 2a2 2 0 0 1 0 2.8L9.2 19.6 4 21l1.4-5.2zM14.2 7.8l2 2"/><path fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.4" d="M13.8 5.4l4.8 4.8"/>`,
  ),
  /** A sand bucket with a spade. */
  sandbox: svg(
    `<path fill="currentColor" d="M5 8.5h11l-1.4 11.2a1.8 1.8 0 0 1-1.8 1.6H8.2a1.8 1.8 0 0 1-1.8-1.6z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M6 8.5a4.5 4.5 0 0 1 9 0M18.5 3v9.5"/><path fill="currentColor" d="M16.6 12h3.8l-.6 3.2a1.3 1.3 0 0 1-2.6 0z"/>`,
  ),
} as const;
