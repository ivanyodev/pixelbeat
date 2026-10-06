/**
 * Punto de entrada principal de Disco Reproductor MP3.
 * Orquesta la inicialización y el loop de animación.
 *
 * Bus de cues maestro (Mainstage unificado):
 * - kickOnset / kickStrength  → reloj de kick compartido (BH + truss)
 * - sceneEnergy               → RMS suavizado (dimmer global)
 * - buildUp                   → atmósfera pre-drop (humo + wash)
 * - isDropHit                 → fin de build + kick fuerte
 * - strobeGate                → ducking de truss / neón / láseres
 *
 * Capas (jerarquía de atención):
 * 1. Estrobo  2. Agujero negro  3. Láseres  4. Neón  5. Truss  6. Humo
 */

import { initPlayer } from './audio/player.js';
import {
  updateFrequencyData,
  band,
  getAnalyser,
  getRms,
  getPeak,
} from './audio/audio-context.js';
import { updateNeon, decayNeon } from './visualizers/neon.js';
import { updateStrobe, clearStrobe } from './visualizers/strobe.js';
import { updateLasers, clearLasers } from './visualizers/lasers.js';
import { updateSpectrum } from './visualizers/spectrum.js';
import { updateBlackHole, clearBlackHole } from './visualizers/black-hole.js';
import { updateSmokeCannons } from './visualizers/smoke-cannon.js';
import { updateStageLights, clearStageLights } from './visualizers/stage-lights.js';
import { initPanel } from './ui/panel.js';
import { initResize } from './core/resize.js';
import { getAudio } from './audio/player.js';
import { $ } from './core/dom.js';

/** Historial corto de energía espectral para detectar build-ups */
const energyHistory = [];
const ENERGY_HISTORY_LEN = 24;

/** Estado del bus de cues maestro */
let bassAvgKick = 0;
let lastBassSample = 0;
let lastKickTime = 0;
let prevBuildUp = 0;
let sceneEnergy = 0;

/**
 * @param {number} t
 */
function frame(t) {
  requestAnimationFrame(frame);

  let bass = 0;
  let mid = 0;
  let hi = 0;
  let spectralEnergy = 0;
  let rms = 0;
  let peak = 0;
  let buildUp = 0;
  let kickOnset = false;
  let kickStrength = 0;
  let isDropHit = false;

  const analyser = getAnalyser();
  const audio = getAudio();
  const playing = !!(analyser && audio && !audio.paused);

  if (playing) {
    updateFrequencyData();

    bass = band(20, 150);
    mid = band(300, 4000);
    hi = band(4000, 20000);
    spectralEnergy = band(20, 16000);
    rms = getRms();
    peak = getPeak();

    sceneEnergy = sceneEnergy * 0.85 + rms * 0.15;

    energyHistory.push(spectralEnergy);
    if (energyHistory.length > ENERGY_HISTORY_LEN) {
      energyHistory.shift();
    }
    if (energyHistory.length >= 8) {
      const recent = energyHistory.slice(-6);
      const older = energyHistory.slice(0, 6);
      const avgRecent = recent.reduce((a, b) => a + b, 0) / recent.length;
      const avgOlder = older.reduce((a, b) => a + b, 0) / older.length;
      const slope = avgRecent - avgOlder;
      buildUp = slope > 0.012 && avgRecent > 0.08
        ? Math.min(1, slope * 18 + avgRecent * 0.4)
        : 0;
    }

    // Kick maestro único
    bassAvgKick = bassAvgKick * 0.88 + bass * 0.12;
    const kickCooled = t - lastKickTime > 130;
    kickOnset =
      bass > 0.24 &&
      bass > bassAvgKick * 1.25 &&
      bass > lastBassSample + 0.03 &&
      kickCooled;

    if (kickOnset) {
      lastKickTime = t;
      kickStrength = Math.min(1, bass * 1.15 + peak * 0.28 + rms * 0.15);
    }

    isDropHit =
      kickOnset &&
      kickStrength > 0.55 &&
      (prevBuildUp > 0.25 || sceneEnergy > 0.48);

    lastBassSample = bass;
    prevBuildUp = buildUp;
  } else {
    decayNeon();
    energyHistory.length = 0;
    bassAvgKick = 0;
    lastBassSample = 0;
    prevBuildUp = 0;
    sceneEnergy = 0;
  }

  // Estrobo primero → gate real para ducking
  let strobeActive = false;
  if ($('fx-strobe').checked) {
    strobeActive = updateStrobe(t, rms, peak);
  } else {
    clearStrobe();
  }
  const gate = strobeActive;

  if ($('fx-black-hole').checked) {
    updateBlackHole(t, bass, rms, hi, kickOnset, kickStrength, isDropHit);
  } else {
    clearBlackHole();
  }

  updateNeon(t, mid, rms, gate);

  if ($('fx-lasers').checked) {
    updateLasers(hi, gate ? 0.45 : 1);
  } else {
    clearLasers();
  }

  if ($('fx-smoke').checked) {
    updateSmokeCannons(t, buildUp, true);
  } else {
    updateSmokeCannons(t, 0, false);
  }

  if ($('fx-stage-lights').checked) {
    updateStageLights(
      t, bass, mid, hi, rms, peak,
      true, playing,
      kickOnset, kickStrength, isDropHit, gate, buildUp, sceneEnergy
    );
  } else {
    clearStageLights();
  }

  updateSpectrum();
}

function bootstrap() {
  initPlayer();
  initPanel();
  initResize();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
