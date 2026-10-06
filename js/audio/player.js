/**
 * Lógica del reproductor de audio.
 * Gestiona la lista de pistas, carga, reproducción y controles.
 */

import { $ } from '../core/dom.js';
import { initAudio, getGain } from './audio-context.js';

/** @type {Array<{name: string, url: string}>} */
let tracks = [];

/** Índice de la pista actual (-1 si no hay ninguna) */
let cur = -1;

/** Elemento <audio> global */
const audio = new Audio();
audio.preload = 'auto';

/** Evita que timeupdate sobrescriba mientras el usuario arrastra el seek */
let seeking = false;

/**
 * Formatea segundos a m:ss o mm:ss.
 * @param {number} sec
 * @returns {string}
 */
function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60);
  return m + ':' + String(s).padStart(2, '0');
}

/**
 * Actualiza la barra de progreso y los textos de tiempo.
 */
function updateProgress() {
  const seek = $('seek');
  const elapsedEl = $('time-elapsed');
  const remainingEl = $('time-remaining');

  const duration = audio.duration;
  const current = audio.currentTime;

  if (!Number.isFinite(duration) || duration <= 0) {
    seek.max = 0;
    seek.value = 0;
    elapsedEl.textContent = '0:00';
    remainingEl.textContent = '-0:00';
    return;
  }

  if (!seeking) {
    seek.max = duration;
    seek.value = current;
  }

  elapsedEl.textContent = formatTime(current);
  remainingEl.textContent = '-' + formatTime(Math.max(0, duration - current));
}

/**
 * Elimina una pista de la lista por índice.
 * Si era la pista actual, salta a la siguiente disponible.
 * @param {number} i
 */
function removeTrack(i) {
  if (i < 0 || i >= tracks.length) return;

  const wasPlaying = !audio.paused;
  const removedCurrent = i === cur;

  URL.revokeObjectURL(tracks[i].url);
  tracks.splice(i, 1);

  if (!tracks.length) {
    cur = -1;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    $('now').textContent = 'Sin pista';
    updateProgress();
    renderList();
    return;
  }

  if (removedCurrent) {
    // Tras eliminar la actual, el siguiente índice es el mismo i (ya corrido)
    // o 0 si era la última.
    const next = i % tracks.length;
    load(next, wasPlaying);
    return;
  }

  if (i < cur) {
    cur -= 1;
  }

  renderList();
}

/**
 * Renderiza la lista de pistas en el DOM.
 */
function renderList() {
  const ul = $('list');
  ul.innerHTML = '';

  if (!tracks.length) {
    ul.innerHTML = '<li class="player-panel__track player-panel__track--empty">La lista está vacía</li>';
    return;
  }

  tracks.forEach((t, i) => {
    const li = document.createElement('li');
    li.className = 'player-panel__track';
    if (i === cur) {
      li.classList.add('player-panel__track--active');
    }

    const name = document.createElement('span');
    name.className = 'player-panel__track-name';
    name.textContent = t.name;
    name.title = t.name;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'player-panel__remove';
    removeBtn.setAttribute('aria-label', 'Eliminar ' + t.name);
    removeBtn.title = 'Eliminar';
    removeBtn.textContent = '×';
    removeBtn.onclick = (e) => {
      e.stopPropagation();
      removeTrack(i);
    };

    li.appendChild(name);
    li.appendChild(removeBtn);
    li.onclick = () => load(i, true);
    ul.appendChild(li);
  });
}

/**
 * Carga una pista por índice.
 * @param {number} i
 * @param {boolean} play - Si debe empezar a reproducir
 */
export function load(i, play) {
  if (!tracks.length) return;

  initAudio(audio);
  cur = (i + tracks.length) % tracks.length;
  audio.src = tracks[cur].url;
  audio.playbackRate = +$('spd').value;
  $('now').textContent = tracks[cur].name;
  renderList();
  updateProgress();

  if (play) {
    audio.play().catch(() => {});
  }
}

/**
 * Inicializa todos los event listeners del reproductor.
 */
export function initPlayer() {
  // Carga de archivos
  $('files').onchange = (e) => {
    const fs = [...e.target.files].filter(
      (f) => /\.mp3$/i.test(f.name) || f.type === 'audio/mpeg'
    );
    if (!fs.length) return;

    const first = !tracks.length;
    fs.forEach((f) => {
      tracks.push({
        name: f.name.replace(/\.mp3$/i, ''),
        url: URL.createObjectURL(f),
      });
    });
    e.target.value = '';
    renderList();
    if (first) load(0, true);
  };

  // Botones de control
  $('play').onclick = () => {
    initAudio(audio);
    if (cur < 0) {
      load(0, true);
      return;
    }
    audio.paused ? audio.play() : audio.pause();
  };

  $('prev').onclick = () => load(cur - 1, !audio.paused || true);
  $('next').onclick = () => load(cur + 1, true);

  // Eventos del elemento audio
  audio.onplay = () => {
    $('play').textContent = '⏸';
    $('play').setAttribute('aria-label', 'Pausar');
  };

  audio.onpause = () => {
    $('play').textContent = '▶';
    $('play').setAttribute('aria-label', 'Reproducir');
  };

  audio.onended = () => {
    if ($('auto').checked) load(cur + 1, true);
  };

  audio.ontimeupdate = updateProgress;
  audio.onloadedmetadata = updateProgress;
  audio.ondurationchange = updateProgress;

  // Seek interactivo
  const seek = $('seek');
  seek.onpointerdown = () => {
    seeking = true;
  };
  seek.onpointerup = () => {
    seeking = false;
    const t = +seek.value;
    if (Number.isFinite(t)) {
      audio.currentTime = t;
    }
    updateProgress();
  };
  seek.oninput = () => {
    const t = +seek.value;
    const duration = audio.duration;
    $('time-elapsed').textContent = formatTime(t);
    if (Number.isFinite(duration) && duration > 0) {
      $('time-remaining').textContent = '-' + formatTime(Math.max(0, duration - t));
    }
  };
  // Fallback para teclado / accesibilidad
  seek.onchange = () => {
    seeking = false;
    const t = +seek.value;
    if (Number.isFinite(t)) {
      audio.currentTime = t;
    }
    updateProgress();
  };

  // Volumen
  $('vol').oninput = (e) => {
    const v = +e.target.value;
    const g = getGain();
    if (g) {
      g.gain.value = v;
    } else {
      audio.volume = v;
    }
    $('volo').textContent = Math.round(v * 100) + '%';
  };

  // Velocidad
  $('spd').oninput = (e) => {
    const v = +e.target.value;
    audio.playbackRate = v;
    $('spdo').textContent = v.toFixed(2) + 'x';
  };
}

/**
 * Indica si el audio está reproduciéndose.
 * @returns {boolean}
 */
export function isPlaying() {
  return !audio.paused;
}

/**
 * Devuelve el elemento audio (para uso externo si se necesita).
 * @returns {HTMLAudioElement}
 */
export function getAudio() {
  return audio;
}

/**
 * Devuelve el índice actual.
 * @returns {number}
 */
export function getCurrentIndex() {
  return cur;
}
