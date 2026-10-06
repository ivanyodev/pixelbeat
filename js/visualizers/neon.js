/**
 * Texto Neón — La Identidad.
 * Rango: frecuencias medias (voces / melodías, 300–4000 Hz).
 *
 * Comportamiento:
 * - Silencio / intros → parpadeo de letrero descompuesto.
 * - Melodía presente → se estabiliza y respira con el volumen.
 * - Bajo strobeGate → sin peak ni lift agresivo (el flash blanco manda).
 */

import { $ } from '../core/dom.js';
import { isPlaying } from '../audio/player.js';

const neon = $('neon');

neon.innerHTML = [...'PIXEL BEAT']
  .map((c) =>
    c === ' '
      ? '<span class="neon-text__space" aria-hidden="true">&nbsp;</span>'
      : `<span class="neon-text__letter">${c}</span>`
  )
  .join('');

let scale = 0.92;
let mid = 0;
let volAvg = 0;

const MELODY_THRESHOLD = 0.07;

/**
 * @param {number} t
 * @param {number} midBand
 * @param {number} rms
 * @param {boolean} [strobeGate=false]
 */
export function updateNeon(t, midBand, rms, strobeGate = false) {
  mid = mid * 0.55 + midBand * 0.45;
  volAvg = volAvg * 0.9 + Math.min(1, rms) * 0.1;

  const hasMelody = mid > MELODY_THRESHOLD;
  const playing = isPlaying();

  const base = 0.88;
  const melodyLift = hasMelody && !strobeGate ? mid * 0.28 : hasMelody ? mid * 0.12 : 0;
  const breath = hasMelody && !strobeGate ? volAvg * 0.12 : 0;
  const target = base + melodyLift + breath;

  scale += (target - scale) * 0.18;
  neon.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;

  neon.classList.toggle('neon-text--playing', playing && hasMelody);
  neon.classList.toggle('neon-text--peak', !strobeGate && mid > 0.55);
}

export function decayNeon() {
  mid *= 0.88;
  volAvg *= 0.9;
  scale += (0.92 - scale) * 0.08;
  neon.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
  neon.classList.remove('neon-text--playing', 'neon-text--peak');
}
