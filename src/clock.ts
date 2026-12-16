// Time controls: optional clocks, chess.com style (minutes + increment in seconds).
export interface TimeControl {
  id: string;
  group: 'Bullet' | 'Blitz' | 'Rapid' | 'Classical';
  label: string; // "3 | 2"
  base: number; // seconds
  inc: number; // seconds added after each move
}

export const TIME_CONTROLS: TimeControl[] = [
  { id: '1+0', group: 'Bullet', label: '1 min', base: 60, inc: 0 },
  { id: '1+1', group: 'Bullet', label: '1 | 1', base: 60, inc: 1 },
  { id: '2+1', group: 'Bullet', label: '2 | 1', base: 120, inc: 1 },
  { id: '3+0', group: 'Blitz', label: '3 min', base: 180, inc: 0 },
  { id: '3+2', group: 'Blitz', label: '3 | 2', base: 180, inc: 2 },
  { id: '5+0', group: 'Blitz', label: '5 min', base: 300, inc: 0 },
  { id: '10+0', group: 'Rapid', label: '10 min', base: 600, inc: 0 },
  { id: '15+10', group: 'Rapid', label: '15 | 10', base: 900, inc: 10 },
  { id: '30+0', group: 'Classical', label: '30 min', base: 1800, inc: 0 },
  { id: '60+0', group: 'Classical', label: '60 min', base: 3600, inc: 0 },
];
export const GROUP_ICON: Record<TimeControl['group'], string> = { Bullet: '•', Blitz: '⚡', Rapid: '⏱', Classical: '♜' };

export const tcById = (id: string | null | undefined) => TIME_CONTROLS.find((t) => t.id === id) ?? null;

const KEY = 'catchess.tc';
/** The chosen time control, or null for no timer (the default). */
export const chosenTc = () => tcById(localStorage.getItem(KEY));
export const setChosenTc = (id: string | null) => (id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY));
export const tcName = (t: TimeControl | null) => (t ? `${t.group} ${t.label}` : 'No timer');

/** 4:59, 0:59, and tenths under ten seconds: 9.4 */
export function fmtClock(ms: number) {
  ms = Math.max(0, ms);
  if (ms < 10000) return (Math.floor(ms / 100) / 10).toFixed(1);
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
