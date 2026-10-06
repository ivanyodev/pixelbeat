/**
 * Agujero Negro — Núcleo Central.
 * Rango: frecuencias graves (Sub-bass / Kick, 20–150 Hz).
 *
 * Comportamiento:
 * - Estado base: translúcido tipo nube, centro oscuro, sin contornos rígidos.
 * - Golpes de graves → ‘punch’ de expansión + vibración visual que da peso físico al audio.
 */

import { $ } from '../core/dom.js';

const canvas = $('black-hole');
const ctx = canvas.getContext('2d');

/** Partículas expulsadas en un punch fuerte */
const PARTICLES_PER_PUNCH = 90;

/** Cooldown mínimo entre punches grandes (ms) — alineado al bus maestro */
const PUNCH_COOLDOWN_MS = 320;

let width = 0;
let height = 0;
let cx = 0;
let cy = 0;

/** Estado de audio suavizado */
let intensity = 0;
let punch = 0;       // punch inmediato (0-1)
let bassAvg = 0;

/** Pulso expansivo de punch */
let dropPulse = null; // { radius, alpha, maxRadius }
let lastPunchTime = 0;

/** Vibración residual del núcleo */
let shake = 0;

/** Partículas */
/** @type {Array<{x:number,y:number,vx:number,vy:number,baseAlpha:number,baseSize:number,hue:number,maxReach:number}>} */
const particles = [];

/**
 * Ajusta el tamaño del canvas al contenedor.
 */
export function resizeBlackHole() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, rect.width * dpr);
  canvas.height = Math.max(1, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  width = rect.width;
  height = rect.height;
  cx = width / 2;
  cy = height / 2;
}

/**
 * Limpia el canvas y resetea estado (efecto desactivado).
 */
export function clearBlackHole() {
  ctx.clearRect(0, 0, width, height);
  particles.length = 0;
  dropPulse = null;
  intensity = 0;
  punch = 0;
  shake = 0;
}

/**
 * Dispara punch de expansión + partículas (alimentado por el kick maestro).
 * @param {number} t
 * @param {number} strength 0-1
 * @param {boolean} isDrop
 */
function triggerPunch(t, strength, isDrop) {
  if (t - lastPunchTime < PUNCH_COOLDOWN_MS) return;

  lastPunchTime = t;
  punch = Math.min(1, strength * (isDrop ? 1.35 : 1.15));
  shake = isDrop ? 1 : 0.75 + strength * 0.25;

  const maxR = Math.hypot(cx, cy) * 1.1;
  dropPulse = {
    radius: 0,
    alpha: 0.7 + punch * 0.25,
    maxRadius: maxR,
  };

  const maxReach = Math.hypot(cx, cy) * 1.0;
  const count = Math.round(PARTICLES_PER_PUNCH * (0.45 + punch * 0.55));
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = 6 + Math.random() * 22;
    const speed = 2.8 + Math.random() * 6.5 + punch * 2;
    const spread = (Math.random() - 0.5) * 1.2;
    particles.push({
      x: cx + Math.cos(angle) * spawnDist,
      y: cy + Math.sin(angle) * spawnDist,
      vx: Math.cos(angle) * speed + Math.cos(angle + Math.PI / 2) * spread,
      vy: Math.sin(angle) * speed + Math.sin(angle + Math.PI / 2) * spread,
      baseAlpha: 0.65 + Math.random() * 0.3,
      baseSize: 0.9 + Math.random() * 2.8,
      hue: (200 + Math.random() * 80) % 360,
      maxReach,
    });
  }
}

/**
 * Actualiza y dibuja el black-hole según los valores de audio y cues maestros.
 * @param {number} t - Timestamp
 * @param {number} bass - Energía de graves 20–150 Hz (0-1)
 * @param {number} rms - RMS global (0-1)
 * @param {number} hi - Agudos (tinte de halo)
 * @param {boolean} [kickOnset=false] - onset del bus maestro
 * @param {number} [kickStrength=0] - fuerza 0-1 del kick maestro
 * @param {boolean} [isDropHit=false] - fin de build + kick fuerte
 */
export function updateBlackHole(t, bass, rms, hi, kickOnset = false, kickStrength = 0, isDropHit = false) {
  intensity = intensity * 0.8 + Math.min(1, rms) * 0.2;
  bassAvg = bassAvg * 0.88 + bass * 0.12;
  punch *= 0.88;
  shake *= 0.82;

  // Punch solo con kick maestro fuerte (o drop hit) — ya no detector local
  if (kickOnset && (kickStrength > 0.55 || isDropHit)) {
    triggerPunch(t, Math.max(kickStrength, isDropHit ? 0.85 : 0), isDropHit);
  }

  // Offset de vibración física (peso del kick)
  const vibX = (Math.random() - 0.5) * shake * 4.5 * (0.4 + punch);
  const vibY = (Math.random() - 0.5) * shake * 4.5 * (0.4 + punch);
  const ox = cx + vibX;
  const oy = cy + vibY;

  ctx.clearRect(0, 0, width, height);

  // --- 1. Núcleo nube (sin contornos rígidos) ---
  // Radio base + punch de expansión
  const coreRadius = 14 + intensity * 32 + punch * 38 + bass * 18;
  const tSec = t * 0.001;

  // Capa principal: negro denso → fade total (nube)
  const mainFade = coreRadius * 2.9;
  const g0 = ctx.createRadialGradient(ox, oy, 0, ox, oy, mainFade);
  g0.addColorStop(0.0, 'rgba(0,0,0,1)');
  g0.addColorStop(0.16, 'rgba(0,0,0,0.96)');
  g0.addColorStop(0.36, 'rgba(2,0,8,0.68)');
  g0.addColorStop(0.58, 'rgba(4,0,14,0.28)');
  g0.addColorStop(0.8, 'rgba(6,0,16,0.08)');
  g0.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g0;
  ctx.beginPath();
  ctx.arc(ox, oy, mainFade, 0, Math.PI * 2);
  ctx.fill();

  // Blobs de distorsión (aspecto de falla / nube irregular)
  const blobs = [
    { ox: Math.sin(tSec * 0.7) * coreRadius * 0.2, oy: Math.cos(tSec * 0.55) * coreRadius * 0.15, scale: 0.7, a: 0.5 },
    { ox: Math.cos(tSec * 0.9 + 1.2) * coreRadius * 0.24, oy: Math.sin(tSec * 0.65) * coreRadius * 0.18, scale: 0.52, a: 0.38 },
    { ox: Math.sin(tSec * 1.1 + 2.4) * coreRadius * 0.14, oy: Math.cos(tSec * 0.8 + 0.6) * coreRadius * 0.22, scale: 0.88, a: 0.26 },
  ];

  for (const b of blobs) {
    const bx = ox + b.ox;
    const by = oy + b.oy;
    const br = coreRadius * b.scale * 1.85;
    const gb = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    gb.addColorStop(0.0, `rgba(0,0,0,${b.a})`);
    gb.addColorStop(0.5, `rgba(2,0,10,${b.a * 0.4})`);
    gb.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = gb;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Núcleo interior denso (solo fill)
  const solidR = coreRadius * 0.32;
  const gs = ctx.createRadialGradient(ox, oy, 0, ox, oy, solidR * 1.7);
  gs.addColorStop(0.0, 'rgba(0,0,0,1)');
  gs.addColorStop(0.55, 'rgba(0,0,0,0.9)');
  gs.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = gs;
  ctx.beginPath();
  ctx.arc(ox, oy, solidR * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // --- 2. Halo energético (solo con punch / intensidad) ---
  const energy = Math.min(1, Math.max(0, (intensity - 0.3) * 2 + punch * 0.9));
  if (intensity > 0.38 || punch > 0.25) {
    const haloRadius = coreRadius + 5 + intensity * 18 + punch * 12;
    const hue = (220 + punch * 40 + hi * 30) % 360;
    const haloAlpha = 0.1 + energy * 0.5;
    const haloWidth = 1.2 + energy * 6 + punch * 3;

    ctx.beginPath();
    ctx.arc(ox, oy, haloRadius, 0, Math.PI * 2);
    ctx.strokeStyle = `hsla(${hue}, 100%, ${50 + punch * 25}%, ${haloAlpha})`;
    ctx.lineWidth = haloWidth;
    ctx.shadowColor = `hsla(${hue}, 100%, 60%, ${0.4 + energy * 0.35})`;
    ctx.shadowBlur = 12 + energy * 24;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // --- 3. Pulso expansivo del punch ---
  if (dropPulse) {
    dropPulse.radius += 10 + intensity * 5 + punch * 4;
    dropPulse.alpha -= 0.02;

    if (dropPulse.alpha <= 0 || dropPulse.radius > dropPulse.maxRadius) {
      dropPulse = null;
    } else {
      const pHue = (210 + punch * 50) % 360;
      // Glow suave sin borde rígido
      const band = 16;
      const r = dropPulse.radius;
      const gp = ctx.createRadialGradient(ox, oy, Math.max(0, r - band), ox, oy, r + band);
      gp.addColorStop(0.0, 'rgba(0,0,0,0)');
      gp.addColorStop(0.4, `hsla(${pHue}, 90%, 65%, 0)`);
      gp.addColorStop(0.55, `hsla(${pHue}, 100%, 70%, ${dropPulse.alpha * 0.4})`);
      gp.addColorStop(0.72, `hsla(${pHue}, 90%, 55%, ${dropPulse.alpha * 0.12})`);
      gp.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = gp;
      ctx.beginPath();
      ctx.arc(ox, oy, r + band, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- 4. Partículas (expulsión + retorno al núcleo) ---
  const absorbRadius = Math.max(5, coreRadius * 0.3);
  const fullVisualDist = Math.min(width, height) * 0.2;

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    const dx = ox - p.x;
    const dy = oy - p.y;
    const dist = Math.hypot(dx, dy) || 1;

    const force = 0.13 / (dist * 0.012 + 1) + (dist < fullVisualDist ? 0.07 : 0);
    p.vx += (dx / dist) * force;
    p.vy += (dy / dist) * force;
    p.vx *= 0.992;
    p.vy *= 0.992;
    p.x += p.vx;
    p.y += p.vy;

    const proximity = Math.min(1, Math.max(0, (dist - absorbRadius) / (fullVisualDist - absorbRadius)));
    const fade = proximity * proximity;
    const drawAlpha = p.baseAlpha * (0.08 + 0.92 * fade);
    const drawSize = p.baseSize * (0.12 + 0.88 * fade);

    if (dist < absorbRadius || drawAlpha < 0.02) {
      particles.splice(i, 1);
      continue;
    }

    const reach = p.maxReach || Math.hypot(cx, cy);
    if (dist > reach * 1.25) {
      particles.splice(i, 1);
      continue;
    }

    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.35, drawSize), 0, Math.PI * 2);
    ctx.fillStyle = `hsla(${p.hue}, 100%, ${50 + fade * 22}%, ${drawAlpha})`;
    ctx.shadowColor = `hsla(${p.hue}, 100%, 65%, ${drawAlpha * 0.55})`;
    ctx.shadowBlur = 3 + fade * 7;
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}
