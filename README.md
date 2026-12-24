# Dietario

Tu día, tus hábitos y tus cuentas en la misma hoja. Un panel personal con registro sencillo y una vista previa que se puede usar antes de crear la cuenta.

**[Ver la web: dietario-kappa.vercel.app](https://dietario-kappa.vercel.app)**

[![Portada de Dietario](docs/portada.png)](https://dietario-kappa.vercel.app)

## Qué hace

- **Una caja para todo.** Escribes «café 2,50 ayer», «dentista el viernes a las 17» o «hábito caminar 4 veces por semana» y lo entiende. Se enfoca con `/` o `Ctrl/⌘ + K`.
- **Hoy.** Un calendario de taco cuya hoja se arranca al cambiar de día, con las tareas, los hábitos, el ánimo y una nota de cada día.
- **Tareas** con pasos, fecha, hora, prioridad, notas y repetición, y **listas** que se reutilizan.
- **Avisos** en el móvil y el ordenador: tareas con hora, rachas en peligro, cobros de mañana.
- **Mañana y noche.** Dos repasos de un minuto para ver qué toca y para cerrar el día.
- **Voz.** Dictas «café dos cincuenta» en los navegadores que lo permiten.
- **Hábitos** con objetivo semanal, rachas y mapa de todo el año.
- **Dinero** por meses, con presupuestos, gastos fijos, huchas, comparación con el mes anterior, previsión de fin de mes, detector de suscripciones y descarga en CSV.
- **Concentración**, un temporizador a pantalla completa.
- **Resumen** con lo que dicen tus datos, por ejemplo qué hábito coincide con tus mejores días.
- Tema claro y oscuro, siete colores, instalable en el móvil y tolerante a quedarse sin conexión.

## Probarlo en tu ordenador

Hace falta Node 22.18 o posterior.

```bash
npm install
npm run dev
```

Abre <http://localhost:3000>. No hay que configurar nada: sin `DATABASE_URL`, los datos se guardan en la carpeta `data`.

## Desplegar en Vercel

1. En [vercel.com/new](https://vercel.com/new), importa este repositorio.
2. En el proyecto, abre **Storage**, crea una base de datos **Neon (Postgres)** y conéctala. Eso añade `DATABASE_URL`.
3. Vuelve a desplegar. Las tablas se crean solas en la primera visita.

Para comprobarlo, abre `/api/salud`: dice si la base de datos responde, no responde o falta por conectar.

Sirve cualquier Postgres: basta con poner su dirección en `DATABASE_URL`.

## Avisos

Las claves que firman los avisos se crean solas y se guardan en la base de datos. Hace falta que algo visite `/api/avisos` cada pocos minutos:

- **GitHub**, ya preparado en `.github/workflows/avisos.yml`. Es gratis en repositorios públicos, puede retrasarse unos minutos y se pausa si el repositorio pasa 60 días sin cambios. En una copia, define la variable `SITE_URL` en Settings → Secrets and variables → Actions → Variables.
- **Cualquier programador externo** que abra una dirección a intervalos, si quieres más puntualidad.

La dirección no lleva clave a propósito: solo envía lo que ya tocaba, nunca dos veces, y no hace nada si se ha visitado hace menos de 50 segundos. En iPhone los avisos exigen añadir la web a la pantalla de inicio.

## Desplegar con Docker

```bash
docker build -t dietario .
docker run -p 3000:3000 -v dietario:/app/data dietario
```

Así guarda los datos en el volumen, sin base de datos aparte, y solo admite una instancia. Para usar Postgres, añade `-e DATABASE_URL=...`. Ponlo detrás de un proxy con HTTPS que envíe `X-Forwarded-Proto` y `X-Real-IP`: sin el primero, la cookie de sesión no se marca como segura; sin el segundo, el límite de intentos por conexión se puede esquivar.

## Variables

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Dirección de Postgres. Obligatoria en Vercel. |
| `DATA_DIR` | Carpeta de datos cuando no hay Postgres. Por defecto, `./data`. |
| `CONTACT_EMAIL` | Correo que aparece en la página de privacidad y que identifica la web ante los servicios de avisos. Ponlo si vas a abrir la web a otras personas. |

## Seguridad

- Contraseñas con scrypt y sal propia. Las sesiones y los códigos de recuperación se guardan como huella.
- Cookie `HttpOnly` y `SameSite=Lax`, comprobación de origen en todo lo que escribe y límite de intentos.
- Cada consulta filtra por la persona que ha iniciado sesión y todo lo que llega se valida.
- **No envía correos.** No comprueba que el correo sea tuyo y la contraseña olvidada solo se cambia con el código de recuperación que se crea en Ajustes.

## Cómo está hecho

Next.js, React, TypeScript y Postgres, con CSS propio.

```
app/          páginas y API
components/   la interfaz
lib/          lógica: fechas, frases, rachas, dinero, guardado y sesiones
tests/        pruebas de la lógica
```

`npm run check` comprueba tipos, pasa las pruebas y compila. Es lo mismo que ejecuta GitHub en cada cambio.
