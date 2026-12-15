// Draws the cat kings (public/pieces/cat/wK.svg and bK.svg): a sitting cat with a crown.
//   node scripts/cat-king.mjs
import { writeFileSync } from 'node:fs';

const variants = {
  w: { fill: '#f0f0f0', stroke: '#3c3c3c', shade: 'rgba(0,0,0,.15)', shine: '#fff', eye: '#78b94e', inner: '#f4b6c2' },
  b: { fill: '#5f5955', stroke: '#1e1e1e', shade: 'rgba(0,0,0,.22)', shine: 'rgba(255,255,255,.28)', eye: '#e8d25a', inner: '#c98593' },
};

for (const [c, v] of Object.entries(variants)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" style="color-scheme:light only">
  <g stroke="${v.stroke}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">
    <!-- tail curling round the front -->
    <path d="M33 41c5 .3 9.5-2.2 9.8-7.2.3-4.6-3.4-6.4-5.6-5" fill="none" stroke-width="4.2"/>
    <path d="M33 41c5 .3 9.5-2.2 9.8-7.2.3-4.6-3.4-6.4-5.6-5" fill="none" stroke="${v.fill}" stroke-width="2"/>
    <!-- base -->
    <path d="M10.5 45.2c0-3.4 2.3-5 5-5h19c2.7 0 5 1.6 5 5z" fill="${v.fill}"/>
    <!-- body -->
    <path d="M25 22c-6.5 0-10.6 6.3-10.6 12.4 0 3.2.9 5 1.7 5.8h17.8c.8-.8 1.7-2.6 1.7-5.8C35.6 28.3 31.5 22 25 22z" fill="${v.fill}"/>
    <!-- front paws -->
    <path d="M19.6 40.2c0-1.9 1-3.1 2.4-3.1s2.4 1.2 2.4 3.1M25.6 40.2c0-1.9 1-3.1 2.4-3.1s2.4 1.2 2.4 3.1" fill="${v.fill}"/>
    <!-- head with ears -->
    <path d="M15.6 9.6l4.3 4.4a11.5 11.5 0 0 1 10.2 0l4.3-4.4c.5-.5 1.3-.2 1.3.5l-.1 7.4a10.6 10.6 0 0 1 .8 4c0 5.6-5 9.3-11.4 9.3s-11.4-3.7-11.4-9.3c0-1.4.3-2.8.8-4l-.1-7.4c0-.7.8-1 1.3-.5z" fill="${v.fill}"/>
    <!-- inner ears -->
    <path d="M17.3 12.4l2.4 2.5-2.4 1.9zM32.7 12.4l-2.4 2.5 2.4 1.9z" fill="${v.inner}" stroke="none"/>
  </g>
  <!-- crown: five points tipped with pearls, a jewelled band -->
  <defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset=".55" stop-color="#f2b934"/><stop offset="1" stop-color="#c98a12"/></linearGradient></defs>
  <g stroke="#7a560e" stroke-width=".9" stroke-linejoin="round">
    <path d="M18.3 11.2L16.6 4.6l4.3 3.6L25 1.9l4.1 6.3 4.3-3.6-1.7 6.6c-4.4-1.1-9-1.1-13.4 0z" fill="url(#gold)"/>
    <path d="M18.2 10.9c4.5-1.2 9.1-1.2 13.6 0l-.3 3c-4.3-1-8.7-1-13 0z" fill="url(#gold)"/>
    <g fill="#fff6dc"><circle cx="16.6" cy="4.3" r="1.2"/><circle cx="25" cy="1.8" r="1.3"/><circle cx="33.4" cy="4.3" r="1.2"/><circle cx="20.9" cy="7.7" r=".8"/><circle cx="29.1" cy="7.7" r=".8"/></g>
  </g>
  <g stroke="#5a1220" stroke-width=".5">
    <ellipse cx="25" cy="12.4" rx="1.5" ry="1" fill="#e0314f"/>
    <circle cx="21" cy="12.6" r=".75" fill="#3a8ee6" stroke="#123a66"/><circle cx="29" cy="12.6" r=".75" fill="#3a8ee6" stroke="#123a66"/>
  </g>
  <path d="M25 3.6l-2.8 4.3c1-.2 1.9-.2 2.8-.2zM18.9 6.8l1 3.6c.5-.1 1-.2 1.5-.2z" fill="#fff" opacity=".45"/>
  <path d="M25 5.2l2.6 4c.6 0 1.2 0 1.7.1zM31.6 6.9l-.9 3.6c.4 0 .8.1 1.1.2z" fill="#7a560e" opacity=".25"/>
  <!-- face -->
  <g fill="${v.eye}">
    <path d="M18.6 20.2c.6-1.6 3.4-1.6 4 0-.6 1.6-3.4 1.6-4 0zM27.4 20.2c.6-1.6 3.4-1.6 4 0-.6 1.6-3.4 1.6-4 0z"/>
  </g>
  <g fill="${v.stroke}"><ellipse cx="20.6" cy="20.2" rx=".55" ry="1.15"/><ellipse cx="29.4" cy="20.2" rx=".55" ry="1.15"/></g>
  <path d="M23.8 23.3h2.4l-1.2 1.4z" fill="${v.inner}" stroke="${v.stroke}" stroke-width=".6" stroke-linejoin="round"/>
  <path d="M25 24.7c-.3 1.1-1.6 1.4-2.4.8M25 24.7c.3 1.1 1.6 1.4 2.4.8" fill="none" stroke="${v.stroke}" stroke-width=".8" stroke-linecap="round"/>
  <path d="M21.5 24.3l-5.6-.6M21.5 25.3l-5.4 1M28.5 24.3l5.6-.6M28.5 25.3l5.4 1" stroke="${v.stroke}" stroke-width=".6" stroke-linecap="round" opacity=".7"/>
  <!-- shading on the right, a shine on the left -->
  <path d="M29.5 23.2c3.6 2.2 5.4 6.6 5.4 11.2 0 2.6-.6 4.3-1.2 5.2h-3c2.6-3.4 2.4-11.6-1.2-16.4zM33.5 17.6c.6 4.4-1.4 7.6-5 9.4 4.8.4 8.4-3.4 7.4-7.4z" fill="${v.shade}"/>
  <path d="M17.2 18.2c.1-2.4 1.3-4.2 3.2-5.2-1.8 1.8-2.4 3.4-2.4 5.6zM16.4 33.4c.2-3.6 1.6-6.6 4-8.4-1.8 2.6-2.8 5-3 8.4z" fill="${v.shine}"/>
</svg>
`;
  writeFileSync(`public/pieces/cat/${c}K.svg`, svg);
}
