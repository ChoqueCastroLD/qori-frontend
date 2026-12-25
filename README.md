# qori-frontend

El sitio de [qori.cc](https://qori.cc): sorteos y bingos en vivo que cualquiera puede comprobar. Astro (renderizado en el servidor), islas de React, Tailwind y three.js. La API está en [qori-api](https://github.com/ChoqueCastroLD/qori-api).

## En local

```bash
npm ci
cp .env.example .env      # apunta a la API local
npm run dev               # http://localhost:4321
```

En producción el sitio y la API comparten dominio (`/api` va a la API). En local hace falta lo mismo para que la sesión funcione: pon un proxy delante o abre la API con el mismo origen.

Variables de entorno: `PUBLIC_API_URL` es la dirección pública de la API. `API_INTERNAL`, opcional, la de la red privada, para que el servidor no salga a internet a preguntarle.

```bash
npm run build && npm start   # como en producción
npm run check                # tipos
npm test                     # la lógica del bingo y del show (usa bun)
npm run check:mirror         # el algoritmo y los tiempos del show siguen iguales a los de la API (usa bun)
```

## Cómo está organizado

| Carpeta | Qué hay |
|---|---|
| `src/pages` | Una ruta por archivo. `img/` achica las fotos; `healthz` es para el contenedor. |
| `src/layouts` | `Layout` (todo el sitio), `Bare` (lo que va a pantalla completa: el bingo y el show), `Legal`. |
| `src/styles/global.css` | El sistema visual: arriba del todo están la tipografía, los espacios, los radios, las sombras, los colores y el movimiento. Lo primero que hay que leer antes de tocar un estilo. |
| `src/components/raffle` | La página de un sorteo: compra, tarjetas de bingo, cuenta regresiva, transparencia. |
| `src/components/show` | El show en que se sortea. `timeline.ts` dice qué pasa y cuándo; `arena/blocking.ts`, dónde está cada ticket en cada instante; `arena/` lo actúa en 3D; `useShow` lo cuenta en datos (quién sigue, qué acaba de pasar) y `hud/` son los paneles. |
| `src/components/bingo` | La sala de bingo, desde que abre hasta la fiesta. `clock.ts` es el reloj (funciones puras); `useLive` lee del servidor y `useTape` repite una partida; `hud/` son los paneles y `scene/` la sala en 3D. |
| `src/components/hall` | Lo que comparten el bingo y el show: `chat/`, `sound/` (mesa de mezcla, efectos y banda), `scene/` (el estudio en 3D: luces, cámara, tribunas, partículas), ventanas, opciones y la foto del ganador. |
| `src/components/admin` | El panel, una sección por archivo. |
| `src/lib/fair` | Copia exacta del algoritmo de la API: el verificador lo ejecuta en el navegador de quien quiera comprobar. |
| `src/lib` | API, tiempo real, hora del servidor, avisos push, dinero, enlaces. |

## Reglas que conviene respetar

- **La hora es la del servidor.** Todo lo que cuenta segundos usa `serverNow()`, nunca `Date.now()`.
- **El show es una función pura** de los datos publicados y del reloj. Nada de azar en lo que decide qué se ve, salvo chispas y confeti.
- Si cambias una duración en `timeline.ts`, cámbiala también en `qori-api/src/lib/showTiming.ts`. `check:mirror` avisa si se separan.
- **Los sorteos pasados tienen que seguir verificándose.** Los algoritmos v1 y v2 de `lib/fair/show.ts` no se tocan.
- Fotos y avatares pasan siempre por `img()`: hay originales de 5 MB. Solo la primera foto de una página va con prioridad (`eager`).
- **El servidor no escribe nada personal en las páginas.** El nombre, el saldo y los tickets los pone el navegador. Por eso `lib/sharedPage.ts` puede servir la misma copia a todos durante un segundo, que es lo que aguanta el momento en que arranca un sorteo. Una página que dependa de quién la pide tiene que marcarse `cache-control: private, no-store`.
- **Que no haya respuesta no es una respuesta.** `need()` insiste hasta tenerla; nadie queda como "sin sesión" ni compra dos veces por un corte. Lo que gasta lingotes lleva un `requestId`.
- Lo que no es imprescindible (el tipo de cambio) se pide por detrás con `background()`: ninguna página lo espera.
- Sin emojis en la interfaz (iconos en `lib/icons.ts`); la única excepción son las reacciones del bingo y del show.
- **En el bingo y en el show todo sale de un solo reloj** (`Pulse`, `Instant`): la escena y los paneles lo leen, nunca llevan su propia cuenta. Por eso una repetición se pausa, se acelera y salta sin casos especiales.
- Las escenas 3D cumplen un contrato (`Hall` en `bingo/types.ts`, `Arena` en `show/arena/types.ts`) y no saben nada de React. Lo que se dice y se lanza en el chat les llega por `hall/useActing.ts`.
- El escenario del show **nunca insinúa quién gana**: solo actúa lo que ya pasó o está pasando.
- "¿Qué letra sale?" es solo por diversión: no cuesta, no da premio y no toca el sorteo. Que siga así.
- Se dice "tickets" en los sorteos y "tarjetas" en los bingos.
