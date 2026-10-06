/**
 * Cañón de Humo / CO₂ — La Atmósfera.
 * Rango: subidas de energía y build-ups (aumento gradual de densidad espectral).
 *
 * Comportamiento:
 * - Se activa durante las transiciones previas al drop.
 * - Emite chorros de humo translúcidos hacia arriba desde cada cañón
 *   (laterales y central por igual) que difuminan sutilmente el fondo.
 * - Los cañones físicos siguen presentes; el humo se comporta como atmósfera.
 */

import { $ } from '../core/dom.js';

const canvas = $('smoke-canvas');
const ctx = canvas.getContext('2d');

/** Posiciones horizontales relativas (0-1) de los tres cañones */
const POSITIONS = [0.2, 0.5, 0.8];

/** Partículas por frame cuando hay build-up activo (por cañón) */
const PARTICLES_PER_FRAME = 2;

let width = 0;
let height = 0;
let dpr = 1;

/** @type {SmokeParticle[]} */
let particles = [];

let enabled = true;
let buildUpLevel = 0;

/** Referencias a los LEDs de cada cañón */
const leds = [
  $('smoke-led-0'),
  $('smoke-led-1'),
  $('smoke-led-2'),
];

/**
 * Partícula de humo CO₂ — se desplaza principalmente hacia arriba.
 */
class SmokeParticle {
  /**
   * @param {number} originX
   * @param {number} originY
   */
  constructor(originX, originY) {
    this.x = originX + (Math.random() * 14 - 7);
    this.y = originY + (Math.random() * 6 - 3);
    // Emisión vertical con ligera deriva horizontal aleatoria (sin sesgo al centro)
    this.vx = (Math.random() - 0.5) * 1.6;
    this.vy = -Math.random() * 9 - 4;
    this.size = Math.random() * 10 + 8;
    this.alpha = 0.55 + Math.random() * 0.3;
    this.growth = Math.random() * 0.9 + 0.4;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy *= 0.985;
    this.vx *= 0.992;
    this.size += this.growth;
    this.alpha -= 0.0085;
  }

  /**
   * @param {CanvasRenderingContext2D} c
   */
  draw(c) {
    if (this.alpha <= 0) return;
    c.save();
    const gradient = c.createRadialGradient(
      this.x, this.y, 0,
      this.x, this.y, this.size
    );
    gradient.addColorStop(0, `rgba(235, 242, 255, ${this.alpha * 0.9})`);
    gradient.addColorStop(0.4, `rgba(190, 210, 235, ${this.alpha * 0.4})`);
    gradient.addColorStop(1, `rgba(160, 185, 210, 0)`);
    c.fillStyle = gradient;
    c.beginPath();
    c.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}

/**
 * Ajusta el tamaño del canvas al contenedor.
 */
export function resizeSmokeCannons() {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, rect.width * dpr);
  canvas.height = Math.max(1, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  width = rect.width;
  height = rect.height;
}

/**
 * Actualiza el estado visual de los LEDs según el interruptor.
 * @param {boolean} isOn
 */
function setLeds(isOn) {
  enabled = isOn;
  for (const led of leds) {
    if (!led) continue;
    if (isOn) {
      led.classList.remove('smoke-cannons__led--inactive');
      led.classList.add('smoke-cannons__led--active');
    } else {
      led.classList.remove('smoke-cannons__led--active');
      led.classList.add('smoke-cannons__led--inactive');
    }
  }
}

/**
 * Emite partículas desde los cañones hacia arriba (chorros verticales).
 * @param {number} intensity - nivel de build-up (0-1)
 */
function emitCurtain(intensity) {
  const emitY = height - 78;
  const count = Math.max(1, Math.round(PARTICLES_PER_FRAME * (0.4 + intensity * 1.6)));

  for (let c = 0; c < POSITIONS.length; c++) {
    const originX = width * POSITIONS[c];

    for (let i = 0; i < count; i++) {
      particles.push(new SmokeParticle(originX, emitY));
    }
  }
}

/**
 * Limpia el canvas y detiene emisiones (efecto desactivado).
 */
export function clearSmokeCannons() {
  particles = [];
  if (ctx && width && height) {
    ctx.clearRect(0, 0, width, height);
  }
  setLeds(false);
}

/**
 * Actualiza cañones y partículas según nivel de build-up.
 * @param {number} t - Timestamp de requestAnimationFrame
 * @param {number} buildUp - Intensidad de subida de energía (0-1)
 * @param {boolean} isEnabled - Estado del checkbox "Cañón de humo"
 */
export function updateSmokeCannons(t, buildUp, isEnabled) {
  if (!ctx) return;

  if (isEnabled !== enabled) {
    setLeds(isEnabled);
  }

  // Suavizado del nivel de build-up para emisión continua y orgánica
  buildUpLevel = buildUpLevel * 0.82 + buildUp * 0.18;

  ctx.clearRect(0, 0, width, height);

  if (!isEnabled) {
    for (let i = particles.length - 1; i >= 0; i--) {
      particles[i].update();
      particles[i].draw(ctx);
      if (particles[i].alpha <= 0) {
        particles.splice(i, 1);
      }
    }
    return;
  }

  // Emisión sostenida mientras haya build-up (no solo en el pico)
  if (buildUpLevel > 0.08) {
    emitCurtain(buildUpLevel);
  }

  // Actualizar y dibujar
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    particles[i].draw(ctx);
    if (particles[i].alpha <= 0 || particles[i].y + particles[i].size < -30) {
      particles.splice(i, 1);
    }
  }

  // Límite de seguridad
  if (particles.length > 420) {
    particles.splice(0, particles.length - 420);
  }
}
