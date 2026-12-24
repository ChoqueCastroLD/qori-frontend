# qori-frontend

El sitio de [qori.cc](https://qori.cc): sorteos y bingos en vivo que cualquiera puede comprobar. Astro (renderizado en el servidor), islas de React, Tailwind y three.js. La API está en [qori-api](https://github.com/ChoqueCastroLD/qori-api).

## En local

```bash
npm ci
cp .env.example .env      # apunta a la API local
npm run dev               # http://localhost:4321
```

En producción el sitio y la API comparten dominio (`/api` va a la API). En local hace falta lo mismo para que la sesión funcione: pon un proxy delante o abre la API con el mismo origen.

```bash
npm run build && npm start   # como en producción
npm run check                # tipos
npm run check:mirror         # el algoritmo y los tiempos del show siguen iguales a los de la API (usa bun)
```

## Cómo está organizado

| Carpeta | Qué hay |
|---|---|
| `src/pages` | Una ruta por archivo. `img/` achica las fotos; `healthz` es para el contenedor. |
| `src/layouts` | `Layout` (todo el sitio), `Bare` (sala de bingo a pantalla completa), `Legal`. |
| `src/components/raffle` | La página de un sorteo: compra, tarjetas de bingo, cuenta regresiva, transparencia. |
| `src/components/show` | El show de eliminación. `timeline.ts` dice qué pasa y cuándo; los juegos solo dibujan. |
| `src/components/bingo` | La sala de bingo. `engine.ts` es el reloj; `useLive` lee del servidor, `useTape` repite una partida. |
| `src/components/admin` | El panel, una sección por archivo. |
| `src/lib/fair` | Copia exacta del algoritmo de la API: el verificador lo ejecuta en el navegador de quien quiera comprobar. |
| `src/lib` | API, tiempo real, hora del servidor, avisos push, dinero, enlaces. |

## Reglas que conviene respetar

- **La hora es la del servidor.** Todo lo que cuenta segundos usa `serverNow()`, nunca `Date.now()`.
- **El show es una función pura** de los datos publicados y del reloj. Nada de azar en lo que decide qué se ve, salvo chispas y confeti.
- Si cambias una duración en `timeline.ts`, cámbiala también en `qori-api/src/lib/showTiming.ts`. `check:mirror` avisa si se separan.
- **Los sorteos pasados tienen que seguir verificándose.** Los algoritmos v1 y v2 de `lib/fair/show.ts` no se tocan.
- Fotos y avatares pasan siempre por `img()`: hay originales de 5 MB.
- Sin emojis en la interfaz (iconos en `lib/icons.ts`); la única excepción son las reacciones del bingo.
- Se dice "tickets" en los sorteos y "tarjetas" en los bingos.
