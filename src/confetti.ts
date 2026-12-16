import { get as settings } from './settings';
// A burst of confetti over the whole page, for wins.
const COLORS = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#b388ff', '#ff9f1c'];

export function confetti(count = 120): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !settings().confetti || settings().anim === 'off') return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const dx = (Math.random() - 0.5) * 120; // vw drift
    p.style.left = `${50 + (Math.random() - 0.5) * 30}vw`;
    p.style.background = COLORS[i % COLORS.length];
    p.style.setProperty('--dx', `${dx}vw`);
    p.style.setProperty('--rot', `${(Math.random() - 0.5) * 1440}deg`);
    p.style.animationDelay = `${Math.random() * 0.25}s`;
    p.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
    if (i % 3 === 0) p.style.borderRadius = '50%';
    layer.append(p);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 3800);
}
