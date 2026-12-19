# Regio Pool Torneos

Cuadro de doble eliminación para torneos de billar. Es una app aparte de Regio Pool: no comparte base de datos, cuentas ni código. Está hecha para la computadora del organizador y una tele en 1920×1080 (también cabe en laptops de 1366 y 1440). El teléfono sigue funcionando, pero la pantalla grande es la principal.

## Cómo correrla en Windows

Hace falta Node.js 22 o más nuevo, y npm. La base de datos es Neon (Postgres en internet), no el PostgreSQL que esté instalado en la PC. No abras ni uses el del puerto 5432.

En la carpeta del proyecto:

```
npm install
copy .env.example .env
```

Abre `.env` y pega las dos cadenas de Neon (`DATABASE_URL` con pooler y `DIRECT_URL` directa). Los pasos para crear el proyecto en Neon y para publicarla en Render están en [DEPLOY.md](DEPLOY.md).

```
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Abre http://localhost:43124

`npm run dev` crea `.env` desde el ejemplo si no existe. Después hay que pegar las cadenas de Neon: el ejemplo trae textos de relleno, no una base local.

Para que una tele o un celular en la misma red lo vea, el servidor escucha en todas las interfaces (puerto **43124**). Entra con la IP de la PC, por ejemplo `http://192.168.1.20:43124`. Esa misma dirección sale en Datos y es la que llevan los códigos QR. Regio Pool sigue en el 43123.

Si el celular no abre el marcador, Windows a veces bloquea Node en redes privadas. En el aviso del firewall, marca redes privadas y permite el acceso. Los celulares tienen que estar en el mismo Wi-Fi que la computadora.

Otros comandos:

```
npm test
npm run lint
npm run build
npm start
```

`npm run db:seed` borra los torneos locales y deja cuatro de muestra.

## Qué hace

- Crear torneo: nombre, fecha, lugar, modalidad (bola 8, 9, 10 o carambola), carrera a N, cuadro de 16, 32 o 64.
- Anotar jugadores (nombre, apodo, teléfono y número de la tómbola) y empezar. El número es su línea en el cuadro.
- Al capturar un resultado, el ganador avanza y el perdedor cae al lugar que le toca.
- Se puede corregir un resultado si los partidos de adelante no han empezado ni tienen el reloj andando.
- Reloj por partido: iniciar, pausar, reanudar. El tiempo vive en el servidor (marca de inicio + acumulado), así que al recargar no se pierde. En el tablero se ve el promedio de los partidos ya jugados.
- Tablero para la tele: en curso y listos lado a lado, jugados en una retícula. Si hay muchas mesas, las tarjetas se achican y, si no caben, rotan solas. No se enciman con lo ya jugado.
- Cada partida lista o en curso tiene **Ver QR**. Al pulsarlo sale el código grande, para escanearlo desde la tele. Mientras está abierto, la pantalla no rota. El celular abre un marcador grande (+1 / −1, carrera, mesa, reloj, iniciar y terminar). El enlace lleva una clave por partido; no se puede adivinar el de la mesa de al lado. La computadora del organizador sigue pudiendo corregir.
- La hoja imprimible de QR está en QRs.
- Pantalla, tablero, cuadro y el marcador se actualizan solos cada unos 2 segundos, preguntando solo si cambió el número de revisión. Sirve en la casa y detrás del proxy de Render.
- Pantalla (`/torneos/.../pantalla`): sin menús, para dejarla en la tele. Puede rotar entre tablero y cuadro cada 15, 30, 45 o 60 segundos, o quedarse fija. En internet no pide clave. El cuadro tampoco.
- En un cuadro de 16, la hoja muestra perdedores a la izquierda y ganadores a la derecha, ajustada a la ventana. En 32 y 64 se usan pestañas, zoom y scroll.
- Bolsa, premios y revancha están en Datos, no en el tablero de la tele.
- Hoja del cuadro, con pestañas Ganadores / Perdedores / Final, zoom y scroll. En 64 se usa así para que siga cabiendo.
- Lugares, premios opcionales y bolsa (garantizada, entradas, acumulada) en pesos.

No hay cuentas de usuario. En la casa, si `ADMIN_PIN` está vacío, el organizador entra directo. En Render hay que definir `ADMIN_PIN`: crear torneo, jugadores y resultados piden esa clave una vez (queda en una cookie). Pantalla y Cuadro se ven sin clave. El marcador del celular solo entra con el QR de esa partida.

Para dejarla en internet (Render + Neon) sigue [DEPLOY.md](DEPLOY.md).

## Cómo está armado el cuadro

La referencia es la hoja impresa de 16 (sin logos). Las líneas 1 a 32 son renglones para escribir, dos por jugador: 16 jugadores y 8 partidos de ganadores, A1 arriba hasta A8 abajo.

**Ganadores**, de arriba a abajo:

- A1 a A8, luego B1 (ganadores de A1 y A2) hasta B4, C1 y C2, y D1, que es la final de ganadores.
- En 32 se agrega la ronda E (final de ganadores). En 64, la F. La letra sigue el mismo orden.

**Número de la tómbola.** El sorteo se hace afuera. Cada jugador saca una ficha y ese número es su línea: el 1 es la primera línea arriba y el N (16, 32 o 64) es la última abajo. A1 es el 1 contra el 2, A2 el 3 contra el 4, y así. No hay sorteo dentro de la app.

**Perdedores de 16**, leídos de arriba a abajo como la hoja (en la pantalla van de izquierda a derecha):

1. Cruce de la ronda A: Perdedor A8 vs A7, A6 vs A5, A4 vs A3, A2 vs A1.
2. Caen, cruzados para no repetir al que acaba de ganarles: Perdedor B2, B1, B4, B3.
3. Esos cuatro ganadores se cruzan entre sí: los dos de arriba y los dos de abajo.
4. Caen cruzados Perdedor C2 (arriba) y Perdedor C1 (abajo).
5. Semifinal de perdedores. Quien pierde queda 4to.
6. Partido marcado **3ro**: el ganador de la semi contra Perdedor D1. Quien pierde es 3ro. Quien gana es el Ganador de perdedores y va a la gran final contra el ganador de D1.

**32 y 64** repiten el mismo patrón. La primera ronda de perdedores empareja de abajo hacia arriba (A32/A31, …, A2/A1). En cada caída, el orden de entrada se invierte de dos en dos (2, 1, 4, 3, 6, 5…). Así, quien acaba de perder no cae contra el jugador al que le ganó en la ronda anterior. La final de perdedores es un solo partido (otra vez **3ro**) y ya no hay a dónde cruzar: puede ser reencuentro, igual que en la hoja.

La gran final es un solo partido. La línea punteada de la hoja es la revancha, **apagada por defecto**. Si se enciende y gana el que viene de perdedores, juegan otra vez porque los dos cargan una derrota. Si gana el invicto de ganadores, no hay segundo partido.

**Lugares**, por la ronda en que salen:

| Ronda de perdedores | Lugares |
| --- | --- |
| Última (3ro) | 3ro |
| Semifinal | 4to |
| Anterior | 5to y 6to |
| Anterior | 7mo y 8vo |
| … | 9 a 12, 13 a 16, 17 a 24, 25 a 32, 33 a 48, 49 a 64 |

El campeón es 1er y el finalista 2do. La tabla de resultados tiene filas del 1 al 8, con premio opcional.

**Pases (BYE).** El número que nadie sacó queda vacío y es un Pase. Un partido contra Pase se gana solo y avanza enseguida; si el que cae a perdedores es un Pase, el otro también avanza solo. Si las dos líneas de un partido están vacías, ese Pase contra Pase también se resuelve solo. Como los números salen de la tómbola, los pases quedan repartidos al azar.

Un reencuentro de una ronda más vieja sí puede ocurrir antes de la final de perdedores: la hoja evita el de la ronda inmediata, no todos los anteriores. La gran final también puede ser reencuentro.

## Muestra

`npm run db:seed` deja:

- **Copa Buena Bola**: 16 jugadores, a medias, dos mesas con reloj (una pasa de una hora).
- **Relámpago del viernes**: 16, terminado, con lugares y premios.
- **Copa Norte**: cuadro de 32 con 20 jugadores y pases.
- **Reto del sábado**: inscripciones abiertas, todavía sin cuadro.
