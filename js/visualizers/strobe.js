/**
 * Estrobos — destellos cegadores.
 * Rango: picos de amplitud extrema (RMS global + transitorios violentos).
 * Permanecen inactivos la mayor parte del tiempo; solo disparan flashes
 * cortantes y breves sincronizados con los golpes más agresivos / drops.
 *
 * Devuelve true mientras el flash está activo → ducking de otras capas.
 */

import { $ } from '../core/dom.js';

const strobeEl = $('strobe');

let rmsAvg = 0;
let peakAvg = 0;
let lastFlash = 0;
let strobeUntil = 0;

const COOLDOWN_MS = 95;
const FLASH_MS = 42;

export function clearStrobe() {
  strobeUntil = 0;
  strobeEl.style.opacity = 0;
}

/**
 * @param {number} t
 * @param {number} rms
 * @param {number} peak
 * @returns {boolean} flash activo
 */
export function updateStrobe(t, rms, peak) {
  rmsAvg = rmsAvg * 0.94 + rms * 0.06;
  peakAvg = peakAvg * 0.93 + peak * 0.07;

  const isExtremeRms = rms > 0.48 && rms > rmsAvg * 1.35;
  const isViolentPeak = peak > 0.72 && peak > peakAvg * 1.28;
  const cooled = t - lastFlash > COOLDOWN_MS;

  if ((isExtremeRms || isViolentPeak) && cooled) {
    lastFlash = t;
    strobeUntil = t + FLASH_MS;
  }

  const active = t < strobeUntil;
  strobeEl.style.opacity = active ? '1' : '0';
  return active;
}
