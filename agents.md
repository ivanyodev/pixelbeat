# agents.md — Guía para agentes de desarrollo e IA

Este documento describe convenciones, responsabilidades y puntos de extensión del proyecto **Disco Reproductor MP3**. Está pensado para que cualquier agente (humano o IA) pueda mantener y evolucionar el código de forma coherente.

---

## 1. Principios de diseño

1. **Separación estricta de responsabilidades**
   - CSS → solo presentación (BEM + variables)
   - JS de audio → grafo Web Audio + estado de reproducción
   - JS de visualizadores → solo dibujo / efectos visuales
   - JS de UI → interacción de controles (panel, FAB)

2. **Sin dependencias externas de runtime**
   - Solo fuentes de Google Fonts.
   - No hay frameworks, ni jQuery, ni librerías de audio.

3. **ES Modules nativos**
   - Cada archivo es un módulo con `import` / `export`.
   - El punto de entrada es `js/main.js`.

4. **BEM obligatorio en CSS**
   - Bloques nuevos deben seguir la nomenclatura `bloque`, `bloque__elemento`, `bloque--modificador`.
   - No se permiten clases sueltas o estilo utilitario ad-hoc fuera de `typography.css`.

5. **Design tokens centralizados**
   - Cualquier color, sombra, radio o espacio nuevo se define primero en `css/base/variables.css`.

---

## 2. Mapa de módulos y responsabilidades

| Ruta                          | Responsabilidad                                      | Dependencias permitidas          |
|-------------------------------|------------------------------------------------------|----------------------------------|
| `js/core/dom.js`              | Helper `$()`                                         | Ninguna                          |
| `js/core/resize.js`           | Observador de resize de canvas                       | visualizers, core/dom            |
| `js/audio/audio-context.js`   | AudioContext, Analyser, Gain, `band()`, RMS/peak     | core/dom                         |
| `js/audio/player.js`          | Lista de pistas, load/play/pause, controles          | core/dom, audio-context          |
| `js/visualizers/neon.js`      | Texto neón — medios 300–4 kHz (estabiliza + respira) | core/dom, player                 |
| `js/visualizers/strobe.js`    | Estrobo — picos RMS/peak globales                    | core/dom                         |
| `js/visualizers/lasers.js`    | Láseres — agudos 4–20 kHz (nacimiento desde centro)  | core/dom                         |
| `js/visualizers/spectrum.js`  | Canvas de barras                                     | core/dom, audio-context, player  |
| `js/visualizers/black-hole.js`| Agujero negro — graves 20–150 Hz (punch + nube)      | core/dom                         |
| `js/visualizers/smoke-cannon.js` | Humo CO₂ — build-ups (chorros verticales hacia arriba) | core/dom                         |
| `js/visualizers/stage-lights.js` | Luces de escenario (PAR) — chaser + wash + dimmer mid-hi | core/dom                      |
| `js/ui/panel.js`              | Toggle panel / FAB                                   | core/dom                         |
| `js/main.js`                  | Bootstrap + loop `requestAnimationFrame`             | Todos los anteriores             |

**Regla**: Un visualizador **nunca** debe importar otro visualizador. La orquestación solo ocurre en `main.js`.

---

## 2.1 Sincronización Mainstage (bus de cues maestro)

`main.js` calcula **una vez por frame** las señales compartidas y las reparte:

| Cue maestro      | Definición                                              | Consumidores                |
|------------------|---------------------------------------------------------|-----------------------------|
| `kickOnset`      | onset único bass (umbral ~0.24, cooldown 130 ms)        | BH (si fuerte), Truss       |
| `kickStrength`   | 0–1 (bass + peak + rms en el onset)                     | Intensidad punch / chaser   |
| `sceneEnergy`    | RMS suavizado                                           | Dimmer / fase de escena     |
| `buildUp`        | pendiente de `band(20,16000)`                           | Humo, wash truss pre-drop   |
| `isDropHit`      | kick fuerte + buildUp reciente o sceneEnergy alto       | BH punch grande, chaser full|
| `strobeGate`     | flash de estrobo activo                                 | Ducking truss/neón/láseres  |

### Jerarquía de atención (festival)

1. Estrobo → máximo, uso mínimo  
2. Agujero negro → peso del drop / kick fuerte  
3. Láseres → detalle agudo (budget ↓ bajo strobe)  
4. Neón → identidad (sin peak bajo strobe)  
5. Truss PAR → marco; chaser al kick maestro; dimmer ×0.3 bajo strobe  
6. Humo CO₂ → solo build-up  

| Componente       | Rango / cue                          | Comportamiento clave                                      |
|------------------|--------------------------------------|-----------------------------------------------------------|
| Agujero Negro    | kick maestro si strength > 0.55      | Punch + partículas; más fuerte en `isDropHit`             |
| Texto Neón       | mid + RMS; `strobeGate`              | Flicker / respira; sin peak si estrobo                    |
| Láseres          | hi; scale bajo `strobeGate`          | Spawn desde centro; budget reducido con estrobo           |
| Estrobos         | RMS/peak extremos                    | Flash corto; devuelve gate para ducking                   |
| Cañón de Humo    | `buildUp`                            | Chorros verticales en subidas de energía                  |
| Luces escenario  | kick maestro + mid/RMS + gate        | Wash intro; chaser por fuerza; ducking estrobo            |

**Regla**: un solo detector de kick en `main.js`. Los visualizadores no implementan onsets locales de graves.

---

## 3. Cómo añadir un nuevo visualizador

1. Crear `js/visualizers/mi-efecto.js` con:
   - `export function resizeMiEfecto()` (si usa canvas)
   - `export function updateMiEfecto(...datos)` 
2. Registrar el resize en `js/core/resize.js`.
3. Llamar a `updateMiEfecto` dentro del `frame()` de `main.js`.
4. Si necesita CSS, crear `css/components/mi-efecto.css` con BEM y añadirlo a `css/main.css`.
5. Actualizar este `agents.md` y el `README.md`.

---

## 4. Cómo modificar el grafo de audio

- Todo el grafo vive en `audio-context.js`.
- No crear nuevos `AudioContext` en otros archivos.
- Si se necesita un nuevo nodo (filtro, delay, etc.):
  1. Añadirlo en `initAudio()`.
  2. Exportar getters si otros módulos lo necesitan.
  3. Mantener la conexión: `MediaElementSource → Analyser → Gain → destination`.

---

## 5. Convenciones de código

### JavaScript

- Preferir `const` / `let`. Nunca `var`.
- JSDoc en funciones exportadas.
- Nombres en camelCase.
- No mutar el DOM fuera de los módulos de UI / visualizadores autorizados.
- El loop de animación **solo** vive en `main.js`.

### CSS

- Orden de importación en `main.css`:
  1. base (variables → reset → typography)
  2. layout
  3. components
- Un componente = un archivo.
- Evitar selectores de ID en CSS (usar clases BEM). Los IDs se reservan para JS (`getElementById`).

### HTML

- Mantener `lang="es"`.
- Atributos ARIA en controles interactivos.
- Clases BEM ya aplicadas; no mezclar con clases antiguas.

---

## 6. Puntos de atención conocidos

| Tema                        | Detalle                                                                 |
|-----------------------------|-------------------------------------------------------------------------|
| Autoplay de audio           | Los navegadores bloquean `play()` sin gesto de usuario. Se inicia al cargar el primer archivo. |
| Object URLs                 | Se crean con `URL.createObjectURL`. No se revocan automáticamente (aceptable para esta demo). |
| fftSize = 4096              | Compromiso entre resolución y rendimiento. Cambiar solo si se entiende el impacto. |
| `prefers-reduced-motion`    | Desactiva animaciones CSS de parpadeo. Los canvas siguen dibujándose.   |
| Módulos ES                  | Requieren servidor HTTP. No abrir `index.html` como `file://`.          |

---

## 7. Checklist antes de un PR / commit importante

- [ ] Nuevas clases CSS siguen BEM y están en su archivo de componente.
- [ ] Nuevas variables CSS están en `variables.css`.
- [ ] Ningún visualizador importa otro visualizador.
- [ ] `main.js` sigue siendo el único lugar del loop de animación.
- [ ] README y agents.md actualizados si cambió la arquitectura.
- [ ] Se mantiene la compatibilidad con `prefers-reduced-motion`.
- [ ] Los IDs de elementos usados por JS no han cambiado (o se actualizaron todos los `$()`).

---

## 8. Glosario rápido

| Término          | Significado                                              |
|------------------|----------------------------------------------------------|
| Banda / band()   | Media de energía de un rango de frecuencias (0–1)        |
| RMS / getRms()   | Amplitud media de forma de onda (dominio temporal)       |
| Peak / getPeak() | Pico absoluto de forma de onda (transitorios)            |
| Build-up         | Pendiente positiva sostenida de densidad espectral       |
| Punch            | Expansión + vibración del black-hole en un kick          |
| Flux             | Diferencia positiva de energía de agudos (transitorio)   |
| Object URL       | URL temporal creada a partir de un File del usuario      |

---

*Última actualización de arquitectura: estructura modular BEM + ES Modules.*
