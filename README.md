# Disco Reproductor MP3

Reproductor de audio MP3 con visualización en tiempo real inspirada en una discoteca: texto neón animado, láseres, estroboscopio y espectro de frecuencias en espejo.

## Características

- **Carga local de archivos MP3** (múltiples pistas)
- **Lista de reproducción** con selección, anterior / siguiente
- **Controles** de volumen, velocidad de reproducción y autoplay
- **Visualizaciones reactivas al audio (sincronización Mainstage)**:
  - **Agujero negro** — graves 20–150 Hz: nube translúcida + punch de expansión
  - **Texto neón "DISCO"** — medios 300–4000 Hz: flicker en silencio, se estabiliza y respira con la melodía
  - **Láseres** — agudos 4–20 kHz: nacen del centro y se contraen al ocultarse
  - **Estrobos** — picos RMS / transitorios violentos: flashes cortos y raros
  - **Cañones de humo CO₂** — build-ups: chorros verticales hacia arriba en subidas de energía
  - **Luces de escenario (PAR)** — chaser al kick maestro, wash intro, ducking con estrobo; apagadas sin audio
  - **Bus de cues maestro** — kick unificado, build-up, drop hit y strobe gate coordinan las 6 capas
  - Barras de espectro simétricas (graves al centro)
- **Diseño responsive** y soporte de `safe-area` para móviles
- **Accesibilidad básica** (ARIA labels, focus visible, `prefers-reduced-motion`)

## Estructura del proyecto

```
disco-reproductor-mp3/
├── index.html                 # Punto de entrada HTML
├── css/
│   ├── main.css               # Importa todos los módulos CSS
│   ├── base/
│   │   ├── variables.css      # Design tokens (colores, tipografía, espacios)
│   │   ├── reset.css          # Normalización y reset
│   │   └── typography.css     # Utilidades tipográficas
│   ├── layout/
│   │   └── app.css            # Layout principal (grid stage + bars)
│   └── components/
│       ├── neon-text.css      # Texto neón (BEM)
│       ├── strobe.css         # Flash estroboscópico
│       ├── fab.css            # Botón flotante
│       └── player-panel.css   # Panel del reproductor completo
├── js/
│   ├── main.js                # Bootstrap + loop de animación
│   ├── core/
│   │   ├── dom.js             # Helper $()
│   │   └── resize.js          # Observador de redimensionado
│   ├── audio/
│   │   ├── audio-context.js   # AudioContext, Analyser, Gain, band()
│   │   └── player.js          # Lista, carga, controles de reproducción
│   ├── visualizers/
│   │   ├── neon.js            # Lógica del texto neón
│   │   ├── strobe.js          # Lógica del estrobo
│   │   ├── lasers.js          # Canvas de láseres
│   │   ├── spectrum.js        # Canvas de barras de espectro
│   │   ├── black-hole.js      # Agujero negro + partículas
│   │   ├── smoke-cannon.js    # Cañones de humo CO₂
│   │   └── stage-lights.js    # Luces de escenario (PAR / top truss)
│   └── ui/
│       └── panel.js           # Toggle del panel / FAB
├── assets/                    # Recursos estáticos futuros (iconos, etc.)
├── agents.md                  # Guía para agentes / IA de desarrollo
└── README.md                  # Este archivo
```

## Metodología CSS: BEM

Se utiliza la convención **Block Element Modifier**:

| Tipo       | Ejemplo                        | Descripción                          |
|------------|--------------------------------|--------------------------------------|
| Block      | `.neon-text`                   | Componente independiente             |
| Element    | `.neon-text__letter`           | Parte del bloque                     |
| Modifier   | `.neon-text--peak`             | Variación de estado del bloque       |
|            | `.player-panel__track--active` | Variación de estado de un elemento   |

Los design tokens viven en `css/base/variables.css` y se referencian mediante `var(--token)`.

## Cómo ejecutar

No requiere build ni bundler. Al ser ES Modules nativos:

1. Sirve la carpeta con cualquier servidor estático (necesario por la política CORS de módulos):

   ```bash
   # Python
   python -m http.server 8080

   # Node (npx)
   npx serve .

   # VS Code Live Server, etc.
   ```

2. Abre `http://localhost:8080` (o el puerto que uses).

3. Pulsa el botón ♪, carga uno o varios MP3 y reproduce.

> **Nota**: Los archivos se cargan vía `URL.createObjectURL`; no se suben a ningún servidor.

## Arquitectura de JavaScript

```
main.js
  ├── initPlayer()      → audio/player.js
  ├── initPanel()       → ui/panel.js
  ├── initResize()      → core/resize.js
  └── requestAnimationFrame(frame)
        ├── updateFrequencyData() + band() + getRms()/getPeak()
        ├── updateBlackHole(bass 20–150 Hz)
        ├── updateStrobe(RMS + peak)
        ├── updateNeon(mid 300–4000 Hz)
        ├── updateLasers(hi 4–20 kHz)
        ├── updateSmokeCannons(build-up)
        ├── updateStageLights(bass, rms, peak)
        └── updateSpectrum()
```

Cada visualizador es independiente y solo recibe las señales de banda / amplitud que le corresponden. El grafo de audio se crea de forma lazy en el primer gesto del usuario (requisito de los navegadores).

## Escalabilidad futura

La estructura está pensada para crecer sin reescribir el núcleo:

| Evolución posible              | Dónde intervenir                              |
|--------------------------------|-----------------------------------------------|
| Nuevos visualizadores          | `js/visualizers/` + registro en `main.js`     |
| Temas / skins                  | Variables CSS + posible `data-theme`          |
| Soporte de más formatos        | Filtro en `player.js` + `accept` del input    |
| Playlist persistente           | `localStorage` / IndexedDB en `player.js`     |
| Efectos WebGL / Three.js       | Nuevo módulo en `visualizers/`                |
| Build con Vite / esbuild       | Añadir `package.json` sin romper la estructura|
| Tests unitarios                | Aislar funciones puras (`band`, cálculos)     |
| Internacionalización           | Extraer strings a un módulo `i18n/`           |

## Compatibilidad

- Navegadores modernos con soporte de ES Modules y Web Audio API.
- Safari / iOS: se usa `webkitAudioContext` como fallback.
- `prefers-reduced-motion` desactiva animaciones de parpadeo.

## Licencia

Proyecto de demostración. Libre de uso y modificación.
