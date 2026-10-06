/**
 * Gestión del panel flotante del reproductor y el FAB.
 */

import { $ } from '../core/dom.js';

/**
 * Inicializa el toggle del panel mediante el botón FAB y el botón de cierre.
 */
export function initPanel() {
  const panel = $('panel');
  const fab = $('fab');
  const closeBtn = $('panel-close');

  function setOpen(open) {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    fab.setAttribute('aria-label', open ? 'Cerrar reproductor' : 'Abrir reproductor');
    fab.textContent = open ? '×' : '♪';
    fab.classList.toggle('fab--open', open);
  }

  fab.onclick = () => {
    setOpen(panel.hidden);
  };

  if (closeBtn) {
    closeBtn.onclick = () => setOpen(false);
  }
}
