/**
 * Gestión del AudioContext y el grafo de audio.
 * Expone el contexto, el analizador, bandas FFT y métricas de amplitud (RMS / peak).
 */

import { $ } from '../core/dom.js';

/** @type {AudioContext|null} */
let ctx = null;

/** @type {AnalyserNode|null} */
let analyser = null;

/** @type {GainNode|null} */
let gain = null;

/** @type {Uint8Array|null} */
let freq = null;

/** @type {Uint8Array|null} */
let timeDomain = null;

/** RMS suavizado (0-1) */
let rmsSmoothed = 0;

/** Pico de forma de onda suavizado (0-1) */
let peakSmoothed = 0;

/**
 * Inicializa (o reanuda) el AudioContext y conecta el elemento <audio>.
 * @param {HTMLAudioElement} audio
 */
export function initAudio(audio) {
  if (ctx) {
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    return;
  }

  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const src = ctx.createMediaElementSource(audio);

  analyser = ctx.createAnalyser();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0.55;

  gain = ctx.createGain();
  gain.gain.value = +$('vol').value;

  src.connect(analyser);
  analyser.connect(gain);
  gain.connect(ctx.destination);

  freq = new Uint8Array(analyser.frequencyBinCount);
  timeDomain = new Uint8Array(analyser.fftSize);
}

/**
 * Convierte una frecuencia en Hz al índice del bin correspondiente.
 * @param {number} f
 * @returns {number}
 */
export function hz2bin(f) {
  if (!ctx || !freq) return 0;
  return Math.min(freq.length - 1, Math.round(f / (ctx.sampleRate / 2) * freq.length));
}

/**
 * Calcula la media normalizada (0-1) de una banda de frecuencias.
 * @param {number} a - Frecuencia inicial (Hz)
 * @param {number} b - Frecuencia final (Hz)
 * @returns {number}
 */
export function band(a, b) {
  if (!freq || !analyser) return 0;
  let s = 0;
  const i0 = hz2bin(a);
  const i1 = Math.max(i0 + 1, hz2bin(b));
  for (let i = i0; i < i1; i++) {
    s += freq[i];
  }
  return s / (i1 - i0) / 255;
}

/**
 * Rellena buffers de frecuencia y dominio temporal; actualiza RMS y peak.
 */
export function updateFrequencyData() {
  if (!analyser || !freq || !timeDomain) return;

  analyser.getByteFrequencyData(freq);
  analyser.getByteTimeDomainData(timeDomain);

  // RMS real sobre la forma de onda (centrado en 128)
  let sumSq = 0;
  let maxDev = 0;
  const n = timeDomain.length;
  for (let i = 0; i < n; i++) {
    const v = (timeDomain[i] - 128) / 128;
    sumSq += v * v;
    const abs = Math.abs(v);
    if (abs > maxDev) maxDev = abs;
  }
  const rms = Math.sqrt(sumSq / n);

  // Suavizado: ataque rápido, release más lento
  rmsSmoothed = rms > rmsSmoothed
    ? rmsSmoothed * 0.35 + rms * 0.65
    : rmsSmoothed * 0.88 + rms * 0.12;

  peakSmoothed = maxDev > peakSmoothed
    ? peakSmoothed * 0.2 + maxDev * 0.8
    : peakSmoothed * 0.9 + maxDev * 0.1;
}

/** Getters */
export function getAnalyser() {
  return analyser;
}

export function getGain() {
  return gain;
}

export function getFreq() {
  return freq;
}

export function getContext() {
  return ctx;
}

/**
 * RMS global normalizado (0-1 aprox.).
 * @returns {number}
 */
export function getRms() {
  return Math.min(1, rmsSmoothed * 2.2);
}

/**
 * Pico de forma de onda normalizado (0-1).
 * @returns {number}
 */
export function getPeak() {
  return Math.min(1, peakSmoothed);
}
