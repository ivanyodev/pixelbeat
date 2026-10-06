/**
 * Visualizador de barras de espectro (espejo).
 * Graves al centro, agudos hacia los extremos.
 */

import { $ } from '../core/dom.js';
import { band } from '../audio/audio-context.js';
import { getAnalyser } from '../audio/audio-context.js';
import { isPlaying } from '../audio/player.js';

const canvas = $('spec');
const ctx = canvas.getContext('2d');

const NB = 72;
const bar = new Float32Array(NB);

let width = 0;
let height = 0;

/**
 * Ajusta el tamaño del canvas al contenedor.
 */
export function resizeSpectrum() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, rect.width * dpr);
  canvas.height = Math.max(1, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  width = rect.width;
  height = rect.height;
}

/**
 * Dibuja las barras del espectro.
 */
export function updateSpectrum() {
  ctx.clearRect(0, 0, width, height);

  const half = width / 2;
  const bw = half / NB;
  const analyser = getAnalyser();
  const playing = isPlaying();

  for (let i = 0; i < NB; i++) {
    let v = 0;
    if (analyser && playing) {
      const f0 = 20 * Math.pow(1000, i / NB);
      const f1 = 20 * Math.pow(1000, (i + 1) / NB);
      v = Math.min(1, band(f0, f1) * (1 + (i / NB) * 0.9));
      v = Math.pow(v, 1.4);
    }
    bar[i] += (v - bar[i]) * (v > bar[i] ? 0.6 : 0.18);

    const h = Math.max(2, bar[i] * (height - 6));
    const k = i / NB;
    ctx.fillStyle = `hsl(${320 - k * 140}, 100%, ${52 + bar[i] * 14}%)`;
    ctx.fillRect(half + i * bw + 1, height - h, bw - 2, h);
    ctx.fillRect(half - (i + 1) * bw + 1, height - h, bw - 2, h);
  }
}
