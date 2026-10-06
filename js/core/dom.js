/**
 * Utilidades DOM
 * Proporciona acceso seguro a elementos por ID.
 */

/**
 * Obtiene un elemento por su ID.
 * @param {string} id
 * @returns {HTMLElement}
 */
export const $ = (id) => document.getElementById(id);
