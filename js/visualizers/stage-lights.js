/**
 * Luces de escenario (PAR / LED battens) — Mainstage top truss.
 *
 * Alimentado por el bus de cues maestro (main.js):
 * - kickOnset / kickStrength → chaser rítmico (reloj compartido con BH)
 * - isDropHit               → paso full del chaser
 * - strobeGate              → ducking (dimmer ×0.3)
 * - buildUp / sceneEnergy   → wash de intro y atmósfera pre-drop
 *
 * Sin detector de kick local. Sin setInterval.
 */

import { $ } from '../core/dom.js';

const RGB = [
  '255, 43, 28',
  '43, 123, 255',
  '255, 212, 0',
  '30, 255, 107',
  '255, 43, 208',
];

const COLORS = ['red', 'blue', 'yellow', 'green', 'magenta'];

/** Chaser simétrico — tamaño del subset según fuerza del kick */
const CHASER_LIGHT = [
  [0], [4], [2], [1], [3],
];
const CHASER_PAIR = [
  [0, 4], [1, 3], [0, 2], [2, 4], [1, 4],
];
const CHASER_FULL = [
  [0, 2, 4], [1, 3], [0, 1, 2], [2, 3, 4], [0, 1, 2, 3, 4],
];

const PALETTE_WARM = [0, 2];
const PALETTE_COOL = [1, 4];
const PALETTE_NEUTRAL = [1, 3];

const container = $('stage-lights');
const stage = $('stage');

const sets = [[], []];
const beams = [[], []];
const halos = [[], []];
const reflections = [[], []];

const levels = [0, 0, 0, 0, 0];

let enabled = true;
let chaserStep = 0;
let moodPhase = 0;
let ambientDim = 0;
let peakFlash = 0;

function buildDOM() {
  if (!container || !stage || container.dataset.built === '1') return;

  container.innerHTML = '';
  container.dataset.built = '1';

  for (let s = 0; s < 2; s++) {
    const setEl = document.createElement('div');
    setEl.className = 'stage-lights__set';
    setEl.id = `stage-set-${s}`;

    for (let i = 0; i < 5; i++) {
      const light = document.createElement('div');
      light.className = 'stage-lights__light';
      light.dataset.color = COLORS[i];
      light.dataset.index = String(i);
      setEl.appendChild(light);
      sets[s][i] = light;

      const beam = document.createElement('div');
      beam.className = 'stage-lights__beam';
      beam.style.setProperty('--beam-rgb', RGB[i]);
      stage.appendChild(beam);
      beams[s][i] = beam;

      const halo = document.createElement('div');
      halo.className = 'stage-lights__halo';
      halo.style.setProperty('--beam-rgb', RGB[i]);
      stage.appendChild(halo);
      halos[s][i] = halo;

      const refl = document.createElement('div');
      refl.className = 'stage-lights__reflection';
      refl.style.setProperty('--beam-rgb', RGB[i]);
      stage.appendChild(refl);
      reflections[s][i] = refl;
    }

    container.appendChild(setEl);
  }
}

export function resizeStageLights() {
  buildDOM();
  if (!sets[0].length || !stage) return;

  const stageRect = stage.getBoundingClientRect();

  for (let s = 0; s < 2; s++) {
    for (let i = 0; i < 5; i++) {
      const light = sets[s][i];
      const beam = beams[s][i];
      const halo = halos[s][i];
      const refl = reflections[s][i];
      if (!light || !beam) continue;

      const rect = light.getBoundingClientRect();
      const cx = rect.left + rect.width / 2 - stageRect.left;

      const beamW = Math.min(260, stageRect.width * 0.28);
      const haloW = Math.min(360, stageRect.width * 0.38);

      beam.style.left = `${cx - beamW / 2}px`;
      beam.style.top = `${rect.bottom - stageRect.top - 2}px`;
      beam.style.width = `${beamW}px`;

      halo.style.left = `${cx - haloW / 2}px`;
      halo.style.top = `${rect.bottom - stageRect.top - 6}px`;
      halo.style.width = `${haloW}px`;

      const refX = ((rect.left + rect.width / 2 - stageRect.left) / stageRect.width) * 100;
      refl.style.setProperty('--ref-x', `${refX}%`);
    }
  }
}

function applyLight(i, opacity) {
  const on = opacity > 0.025;
  for (let s = 0; s < 2; s++) {
    const light = sets[s][i];
    const beam = beams[s][i];
    const halo = halos[s][i];
    const refl = reflections[s][i];
    if (!light) continue;

    light.style.setProperty('--dimmer', opacity.toFixed(3));

    if (on) {
      light.classList.add('stage-lights__light--on');
      beam.style.opacity = String(opacity);
      halo.style.opacity = String(opacity * 0.78);
      refl.style.opacity = String(opacity * 0.48);
    } else {
      light.classList.remove('stage-lights__light--on');
      beam.style.opacity = '0';
      halo.style.opacity = '0';
      refl.style.opacity = '0';
    }
  }
}

export function clearStageLights() {
  enabled = false;
  ambientDim = 0;
  peakFlash = 0;
  moodPhase = 0;
  for (let i = 0; i < 5; i++) {
    levels[i] = 0;
    applyLight(i, 0);
  }
}

function emotionalPalette(bass, mid, hi) {
  if (bass + mid * 0.6 > hi * 1.15 + 0.08) return PALETTE_WARM;
  if (hi > mid * 0.9 && hi > bass * 0.7) return PALETTE_COOL;
  return PALETTE_NEUTRAL;
}

/**
 * @param {number} t
 * @param {number} bass
 * @param {number} mid
 * @param {number} hi
 * @param {number} rms
 * @param {number} peak
 * @param {boolean} isEnabled
 * @param {boolean} isPlaying
 * @param {boolean} [kickOnset=false]
 * @param {number} [kickStrength=0]
 * @param {boolean} [isDropHit=false]
 * @param {boolean} [strobeGate=false]
 * @param {number} [buildUp=0]
 * @param {number} [sceneEnergy=0]
 */
export function updateStageLights(
  t, bass, mid, hi, rms, peak,
  isEnabled, isPlaying,
  kickOnset = false, kickStrength = 0, isDropHit = false,
  strobeGate = false, buildUp = 0, sceneEnergy = 0
) {
  buildDOM();
  if (!sets[0].length) return;

  if (!isEnabled || !isPlaying) {
    if (enabled || levels.some((v) => v > 0.01)) clearStageLights();
    return;
  }

  if (rms < 0.03 && bass < 0.04 && mid < 0.04 && peak < 0.05) {
    for (let i = 0; i < 5; i++) {
      levels[i] *= 0.7;
      if (levels[i] < 0.02) levels[i] = 0;
      applyLight(i, levels[i]);
    }
    ambientDim = 0;
    peakFlash = 0;
    enabled = true;
    return;
  }

  enabled = true;

  // Duck factor cuando el estrobo manda
  const duck = strobeGate ? 0.3 : 1;

  // Dimmer base
  const midHi = Math.min(1, mid * 0.65 + hi * 0.55);
  const dimmerTarget = Math.min(1, rms * 0.75 + midHi * 0.55 + peak * 0.15);
  ambientDim = ambientDim * 0.88 + dimmerTarget * 0.12;

  // Peak flash solo si NO hay estrobo
  if (!strobeGate) {
    const isEnergySpike = (midHi > 0.5 && midHi > ambientDim * 1.35) || peak > 0.75;
    if (isEnergySpike) {
      peakFlash = Math.max(peakFlash, Math.min(1, 0.4 + midHi * 0.45 + peak * 0.25));
    }
  }
  peakFlash *= 0.9;
  if (peakFlash < 0.04) peakFlash = 0;

  // ── Chaser: solo kick maestro ──
  if (kickOnset && kickStrength > 0.05) {
    chaserStep += 1;

    let steps;
    let burst;
    if (isDropHit || kickStrength > 0.75) {
      steps = CHASER_FULL;
      burst = Math.min(1, 0.7 + kickStrength * 0.35);
    } else if (kickStrength > 0.45) {
      steps = CHASER_PAIR;
      burst = Math.min(1, 0.5 + kickStrength * 0.45);
    } else {
      steps = CHASER_LIGHT;
      burst = Math.min(1, 0.4 + kickStrength * 0.4);
    }

    const step = steps[chaserStep % steps.length];
    for (let i = 0; i < 5; i++) {
      if (step.includes(i)) {
        levels[i] = Math.min(1, Math.max(levels[i], burst));
      }
    }
  }

  // ── Wash intro / pre-drop (no en drop denso) ──
  const isLowEnergy = sceneEnergy < 0.22 && bass < 0.2 && buildUp < 0.15;
  const isBuildAtmosphere = buildUp > 0.2 && sceneEnergy < 0.45;

  if ((isLowEnergy || isBuildAtmosphere) && mid > 0.04 && !strobeGate) {
    moodPhase = (moodPhase + mid * 0.004) % 1;
    const palette = emotionalPalette(bass, mid, hi);
    const idxInPal = Math.floor(moodPhase * palette.length) % palette.length;
    const nextInPal = (idxInPal + 1) % palette.length;
    const blend = (moodPhase * palette.length) % 1;
    const a = palette[idxInPal];
    const b = palette[nextInPal];
    const washCap = isBuildAtmosphere ? 0.38 : 0.28;
    const washLevel = Math.min(washCap, 0.08 + ambientDim * 0.3 + buildUp * 0.12);

    levels[a] = Math.max(levels[a], washLevel * (1 - blend * 0.5));
    levels[b] = Math.max(levels[b], washLevel * (0.35 + blend * 0.65));
  }

  // Release
  const release = rms > 0.45 ? 0.88 : rms > 0.25 ? 0.82 : 0.74;

  for (let i = 0; i < 5; i++) {
    levels[i] *= release;
    if (levels[i] < 0.02) levels[i] = 0;

    let out = levels[i];
    if (out > 0.02 && peakFlash > 0.05) {
      out = Math.min(1, out + peakFlash * 0.3);
    }

    out *= duck;

    const opacity = out > 0 ? Math.min(1, 0.15 + out * 0.85) : 0;
    applyLight(i, opacity);
  }
}
