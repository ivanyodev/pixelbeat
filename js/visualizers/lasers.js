/**
 * Láseres — Geometría de Luz.
 * Rango: frecuencias agudas y transitorios rápidos (4 kHz – 20 kHz).
 *
 * Comportamiento:
 * - Se generan de forma individual y dinámica.
 * - Nacen estrictamente desde el centro de la pantalla hacia los laterales
 *   al ritmo de los impactos agudos.
 * - Se contraen de vuelta al centro para ocultarse.
 */

import { $ } from '../core/dom.js';

const canvas = $('lasers');
const ctx = canvas.getContext('2d');

/** Menos rayos = más legibles y “láser de escenario” */
const RAYS = 14;

/** Progreso de longitud de cada rayo (0 = solo centro, 1 = longitud completa) */
const length = new Float32Array(RAYS);

/** Intensidad / opacidad de cada rayo */
const intensity = new Float32Array(RAYS);

/** Ángulo fijo de cada slot de rayo */
const angles = new Float32Array(RAYS);
for (let i = 0; i < RAYS; i++) {
  angles[i] = (i / RAYS) * Math.PI * 2 + 0.04;
}

let width = 0;
let height = 0;
let hiAvg = 0;

/**
 * Ajusta el tamaño del canvas al contenedor.
 */
export function resizeLasers() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, rect.width * dpr);
  canvas.height = Math.max(1, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  width = rect.width;
  height = rect.height;
}

/**
 * Limpia el canvas de láseres (efecto desactivado).
 */
export function clearLasers() {
  ctx.clearRect(0, 0, width, height);
  length.fill(0);
  intensity.fill(0);
  hiAvg = 0;
}

/**
 * Dibuja los láseres según la energía de agudos.
 * Cada rayo nace desde el centro y se retrae al centro al apagarse.
 * @param {number} hi - Energía de agudos 4–20 kHz (0-1)
 * @param {number} [intensityScale=1] - reduce budget bajo estrobo (ducking)
 */
export function updateLasers(hi, intensityScale = 1) {
  const flux = Math.max(0, hi - hiAvg);
  hiAvg = hiAvg * 0.82 + hi * 0.18;

  const scale = Math.max(0, Math.min(1, intensityScale));

  // Budget de spawns: solo en transitorios reales, pocos a la vez
  const spawnBudget = Math.min(
    2,
    Math.round(
      Math.min(1, flux * 8 + (flux > 0.025 ? hi * 0.4 : 0)) * 3 * scale
    )
  );

  let spawned = 0;
  if (spawnBudget > 0) {
    for (let attempt = 0; attempt < RAYS && spawned < spawnBudget; attempt++) {
      const i = (Math.random() * RAYS) | 0;
      // Solo slots casi apagados
      if (intensity[i] < 0.12 && length[i] < 0.08) {
        intensity[i] = 0.88 + Math.random() * 0.12;
        length[i] = 0; // nace en el centro
        spawned++;
      }
    }
  }

  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const L = Math.hypot(cx, cy);

  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  for (let i = 0; i < RAYS; i++) {
    if (intensity[i] > 0.1) {
      // Expansión rápida desde el centro
      length[i] += (1 - length[i]) * 0.28;
      if (length[i] > 0.997) length[i] = 1;
    } else {
      // Contracción hacia el centro (ocultarse)
      length[i] *= 0.78;
      if (length[i] < 0.015) length[i] = 0;
    }

    intensity[i] *= 0.905;
    if (intensity[i] < 0.035) {
      intensity[i] = 0;
      length[i] = 0;
      continue;
    }

    if (length[i] < 0.02) continue;

    const a = intensity[i];
    const len = length[i];
    const ang = angles[i];
    const col = i % 2 ? '25,240,255' : '255,43,214';

    const ex = cx + Math.cos(ang) * L * len;
    const ey = cy + Math.sin(ang) * L * len;

    ctx.strokeStyle = `rgba(${col},${a})`;
    ctx.shadowColor = `rgb(${col})`;
    ctx.shadowBlur = 10 + a * 8;
    ctx.lineWidth = 1.1 + a * 2.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'source-over';
}
