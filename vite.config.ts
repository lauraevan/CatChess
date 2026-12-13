import { defineConfig } from 'vite';

// A relative base lets the built site run from any folder (GitHub Pages, Vercel, a USB stick…).
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
});
