/**
 * Gestión centralizada del redimensionado de canvas.
 */

import { resizeLasers } from '../visualizers/lasers.js';
import { resizeSpectrum } from '../visualizers/spectrum.js';
import { resizeBlackHole } from '../visualizers/black-hole.js';
import { resizeSmokeCannons } from '../visualizers/smoke-cannon.js';
import { resizeStageLights } from '../visualizers/stage-lights.js';
import { $ } from './dom.js';

/**
 * Inicializa el observador de redimensionado.
 */
export function initResize() {
  const app = $('app');

  const onResize = () => {
    resizeBlackHole();
    resizeLasers();
    resizeSpectrum();
    resizeSmokeCannons();
    resizeStageLights();
  };

  new ResizeObserver(onResize).observe(app);
  addEventListener('resize', onResize);
  onResize();
}
