// All sounds are synthesized with Web Audio, so there are no audio files to license or load.
import { get as settings } from './settings';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

/** Everything plays through one gain node, so the volume setting covers every sound. */
function out(c: AudioContext): GainNode {
  if (!master) {
    master = c.createGain();
    master.connect(c.destination);
  }
  // Squared, so the slider feels even to the ear.
  master.gain.value = Math.pow(settings().volume / 100, 2) * 1.4;
  return master;
}
let muted = localStorage.getItem('catchess.muted') === '1';

function ac(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem('catchess.muted', m ? '1' : '0');
}

/** A short filtered noise burst: the "clack" of a wooden piece. */
function knock(c: AudioContext, at: number, freq: number, gain: number, len = 0.07) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 4);
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 1.4;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(bp).connect(g).connect(out(c));
  src.start(at);
  // A little body tone under the click.
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq / 6, at);
  o.frequency.exponentialRampToValueAtTime(freq / 12, at + len);
  const og = c.createGain();
  og.gain.setValueAtTime(gain * 0.5, at);
  og.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.connect(og).connect(out(c));
  o.start(at);
  o.stop(at + len);
}

function tone(c: AudioContext, at: number, freq: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out(c));
  o.start(at);
  o.stop(at + dur + 0.05);
}

export type SoundName = 'move' | 'capture' | 'check' | 'castle' | 'promote' | 'start' | 'win' | 'lose' | 'illegal' | 'hydra' | 'unlock';

export function play(name: SoundName) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.01;
  switch (name) {
    case 'move':
      knock(c, t, 1800, 0.9);
      break;
    case 'capture':
      knock(c, t, 2600, 1.1);
      knock(c, t + 0.05, 1500, 0.8);
      break;
    case 'castle':
      knock(c, t, 1800, 0.8);
      knock(c, t + 0.11, 1700, 0.8);
      break;
    case 'check':
      knock(c, t, 2000, 0.8);
      tone(c, t, 880, 0.18, 0.12, 'triangle');
      tone(c, t + 0.09, 1175, 0.22, 0.1, 'triangle');
      break;
    case 'promote':
      knock(c, t, 1800, 0.8);
      [660, 880, 1320].forEach((f, i) => tone(c, t + i * 0.07, f, 0.25, 0.08, 'triangle'));
      break;
    case 'illegal':
      tone(c, t, 180, 0.15, 0.12, 'square');
      break;
    case 'start':
      [523, 784].forEach((f, i) => tone(c, t + i * 0.1, f, 0.35, 0.1, 'triangle'));
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(c, t + i * 0.12, f, 0.5, 0.1, 'triangle'));
      break;
    case 'lose':
      [392, 330, 262].forEach((f, i) => tone(c, t + i * 0.16, f, 0.5, 0.1, 'triangle'));
      break;
    case 'unlock':
      [784, 988, 1175, 1568].forEach((f, i) => tone(c, t + i * 0.08, f, 0.4, 0.08, 'sine'));
      break;
    case 'hydra': {
      // A low, slow, uneasy chord.
      [55, 82.4, 116.5].forEach((f, i) => tone(c, t + i * 0.35, f, 3.2, 0.07, 'sawtooth'));
      tone(c, t + 1, 233, 2.5, 0.05, 'sine');
      break;
    }
  }
}
