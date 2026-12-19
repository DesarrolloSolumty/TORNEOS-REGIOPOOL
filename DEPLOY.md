# Publicar Regio Pool Torneos en internet

La página queda en Render (plan gratis) y los datos en Neon (Postgres gratis). No hace falta instalar PostgreSQL en la computadora. No uses el PostgreSQL que ya tengas en el puerto 5432.

Hazlo en este orden: Neon, GitHub, Render.

## 1. Crear la base en Neon

1. Entra a https://neon.tech y crea una cuenta (puede ser con Google o GitHub).
2. Pulsa **New project** (o **Create project**).
3. Ponle nombre, por ejemplo `regio-pool-torneos`. La región puede quedarse la que salga. Pulsa crear.
4. Cuando abra el proyecto, busca **Connect** o **Connection details**.
5. Copia las **dos** cadenas. Neon las muestra con nombres como estos:
   - **Pooled connection** (a veces dice *pooler*). Esa va en `DATABASE_URL`. El servidor lleva `-pooler` en el nombre, por ejemplo `ep-algo-pooler.us-east-1.aws.neon.tech`.
   - **Direct connection** (sin pooler). Esa va en `DIRECT_URL`. Es el mismo texto, pero el servidor **no** lleva `-pooler`.
6. Pégalas en el Bloc de notas un momento. No las mandes por chat. Si Neon solo te enseña una, copia esa y arma la otra: quita o agrega `-pooler` en el nombre del servidor, según cuál te falte.
7. Las dos deben llevar `sslmode=require`. Si no lo traen, agrégalo.
8. Solo a la cadena **pooled** (`DATABASE_URL`) agrégale al final `&pgbouncer=true` si no lo trae. La directa (`DIRECT_URL`) no lo lleva. Sin eso, Neon a veces responde que el prepared statement ya existe.

## 2. Subir el código a un repo privado de GitHub

1. Entra a https://github.com e inicia sesión.
2. Arriba a la derecha, el **+** y luego **New repository**.
3. Nombre, por ejemplo `regio-pool-torneos`. Marca **Private**. No marques “Add a README”. Pulsa **Create repository**.
4. En la página del repo vacío, pulsa **Add file** y luego **Upload files**.
5. El botón **choose your files** del navegador **no sube carpetas**. Arrastra las carpetas desde el Explorador de Windows hasta la página de GitHub (puedes arrastrar varias a la vez).
6. Arrastra todo el proyecto **menos** estas carpetas y archivos:
   - `node_modules`
   - `.next`
   - `.env` (ahí van las claves; no debe subirse)
   - Si ves `prisma/dev.db`, tampoco.
7. Abajo escribe un mensaje, por ejemplo `Primera subida`, y pulsa **Commit changes**.

## 3. Crear el servicio en Render

1. Entra a https://render.com y crea una cuenta. Conviene entrar con GitHub para que vea el repo.
2. Pulsa **New** y luego **Web Service**.
3. Elige el repo `regio-pool-torneos`. Si no sale, pulsa configurar la cuenta de GitHub y autoriza ese repo.
4. Rellena así:
   - **Name:** `regio-pool-torneos` (Render te da una dirección `https://regio-pool-torneos.onrender.com`; si el nombre está ocupado, te propone otro: anótalo).
   - **Region:** la que quieras.
   - **Branch:** `main` (o la rama donde subiste los archivos).
   - **Runtime:** Node.
   - **Build command:**

     ```
     npm install && npx prisma generate && npx prisma migrate deploy && npm run build
     ```

   - **Start command:**

     ```
     npm start
     ```

   - **Instance type:** Free.
   - **Node version:** 22.21.1 (en Environment, variable `NODE_VERSION` con valor `22.21.1`). El archivo `render.yaml` del repo ya trae este valor por si usas Blueprint.
5. Antes de crear, abre **Environment** (o **Environment Variables**) y agrega:

   | Nombre | Valor |
   | --- | --- |
   | `DATABASE_URL` | La cadena **pooled** de Neon |
   | `DIRECT_URL` | La cadena **directa** de Neon |
   | `PUBLIC_BASE_URL` | La dirección de Render, sin barra al final. Ejemplo: `https://regio-pool-torneos.onrender.com` |
   | `ADMIN_PIN` | Una clave que solo sepas tú, por ejemplo 6 números. La tele no la pide. |
   | `NODE_VERSION` | `22.21.1` |

6. Pulsa **Create Web Service**. El primer deploy tarda varios minutos. Cuando diga **Live**, abre la dirección.

Si `PUBLIC_BASE_URL` no es exactamente la dirección que Render te dio, los QR van a apuntar mal. Puedes cambiarla después en **Environment** y Render vuelve a desplegar.

## 4. Semilla (opcional)

La semilla borra los torneos que haya y deja cuatro de muestra. Solo hazlo la primera vez, o cuando quieras empezar de cero.

1. En Render, abre tu servicio.
2. Arriba, **Shell**.
3. Cuando abra la consola, escribe:

   ```
   npm run db:seed
   ```

4. Cierra el shell. Recarga la página: deben salir Copa Buena Bola, Relámpago del viernes, Copa Norte y Reto del sábado.

Si prefieres un torneo vacío, no corras la semilla. Entra, pon la clave `ADMIN_PIN` y crea el torneo.

## 5. Cómo se usa ya publicada

- La **Pantalla** y el **Cuadro** los abre cualquiera. Esas direcciones son para la tele. No piden clave.
- Crear torneo, jugadores, resultados, datos y la hoja de QR sí piden `ADMIN_PIN` una vez. El navegador la recuerda.
- Cada partida en curso o lista tiene un QR. El celular lo escanea y anota +1 y −1. Ese enlace solo sirve para esa partida.
- En Datos se ve la dirección pública que llevan los QR. Debe coincidir con `PUBLIC_BASE_URL`.

## 6. Cómo actualizar después

1. En tu carpeta, cambia lo que haya que cambiar.
2. En GitHub abre el repo, **Add file** → **Upload files**.
3. Arrastra otra vez los archivos cambiados (y las carpetas, arrastrando, no con “elegir archivos”).
4. No subas `node_modules`, `.next` ni `.env`.
5. **Commit changes**.
6. Render, si está conectado al repo, empieza un deploy solo. Si no arranca, en el servicio pulsa **Manual Deploy** → **Deploy latest commit**.

## 7. El plan gratis se duerme

En el plan Free, si nadie entra en unos **15 minutos**, Render apaga el servicio. La primera visita después tarda **unos 30 a 60 segundos** en despertar. La base en Neon no se borra. La tele, si se queda la noche sin usarse, va a tardar ese rato la primera vez del día.
