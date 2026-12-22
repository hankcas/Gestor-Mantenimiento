# Gestor de mantenimiento industrial

[![CI](https://github.com/hankcas/Gestor-Mantenimiento/actions/workflows/ci.yml/badge.svg)](https://github.com/hankcas/Gestor-Mantenimiento/actions/workflows/ci.yml)

Aplicación para organizar el mantenimiento de una planta: máquinas, órdenes de trabajo, atrasos y fallas, con acceso para supervisor y técnico.

Hecho con **React**, **Node.js con Express** y **PostgreSQL**.

**[Ver la demo](https://gestor-mantenimiento-industrial.vercel.app)**: entra con un clic como supervisor o técnico, sin registrarte. Los datos son ficticios y se reinician cada día.

## Qué se puede hacer

- **Panel:** órdenes abiertas y atrasadas, máquinas detenidas y fallas por máquina en los últimos 30 días.
- **Órdenes:** buscar sin preocuparse por las tildes, filtrar por estado o máquina, y crear, iniciar y cerrar trabajos.
- **Máquinas:** estado, órdenes abiertas y fallas de cada equipo.
- **Demo:** entrar como supervisor o técnico con un clic, sin registrarse.

## Cómo ejecutarlo

Necesitas **Node.js 22 o superior** y **Docker**.

```bash
docker compose up -d --wait   # enciende PostgreSQL

cd backend
npm install
cp .env.example .env
npm run db:migrar             # crea las tablas
npm run db:ejemplo            # carga los datos de ejemplo
npm test
npm run dev                   # API en http://localhost:3000
```

En otra terminal:

```bash
cd frontend
npm install
npm test
npm run dev                   # página en http://localhost:5173
```

Para borrar todo y volver a cargar los datos de ejemplo: `npm run db:ejemplo -- --reiniciar`.

Las pruebas de la API usan una base aparte (`mantenimiento_test`), así que no tocan los datos de desarrollo.

## Roles

| Puede… | Supervisor | Técnico |
|---|:---:|:---:|
| Ver el panel de la planta | Sí | No |
| Ver órdenes | Todas | Solo las suyas |
| Crear y asignar órdenes | Sí | No |
| Iniciar y cerrar órdenes | No | Solo las suyas |
| Ver máquinas | Sí | Sí |
| Cambiar el estado de una máquina | Sí | No |

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/salud` | Comprueba que la API y la base respondan |
| POST | `/api/sesion` | Ingresar: `{ "correo", "clave" }` |
| POST | `/api/sesion/demo` | Entrar a la demo: `{ "rol": "supervisor" }` o `"tecnico"`. Solo si `DEMO_ACTIVA=true` |
| GET | `/api/sesion/demo` | Si la demo está activa |
| GET | `/api/sesion` | Quién tiene la sesión abierta |
| DELETE | `/api/sesion` | Salir |
| GET | `/api/ordenes` | Lista con `buscar`, `estado`, `maquina`, `pagina` y `por_pagina` |
| GET | `/api/ordenes/:id` | Detalle de una orden |
| POST | `/api/ordenes` | Crear una orden |
| POST | `/api/ordenes/:id/iniciar` | Iniciar el trabajo |
| POST | `/api/ordenes/:id/cerrar` | Cerrar: `{ "trabajo_realizado" }` |
| GET | `/api/maquinas` | Máquinas con sus órdenes abiertas y fallas de 30 días |
| PATCH | `/api/maquinas/:id` | Cambiar el estado: `{ "estado" }` |
| GET | `/api/panel` | Resumen, órdenes atrasadas y fallas por máquina |
| GET | `/api/tecnicos` | Técnicos activos, para asignar órdenes |
| GET | `/api/tareas/reiniciar-demo` | Reinicia la demo. La llama Vercel cada día con `CRON_SECRET` |

Los errores llegan como `{ "error": "mensaje", "campos": { "titulo": "qué corregir" } }`.

## Seguridad

- La sesión va en una cookie `HttpOnly`, que el JavaScript de la página no puede leer, y en la base solo se guarda su hash. Al salir queda anulada de verdad.
- El ingreso se bloquea 15 minutos tras 10 intentos fallidos, y no revela si un correo está registrado. La cuenta se guarda en la base, así vale para todas las copias de la API.
- En la demo, cada IP puede hacer hasta 100 cambios cada 15 minutos.
- Los permisos se revisan en el servidor en cada petición. Una orden ajena responde igual que una que no existe.
- Todas las consultas SQL usan parámetros.

## Interfaz

- **Los filtros viven en la dirección** (`/ordenes?estado=atrasada`): se conservan al volver atrás y se pueden compartir.
- **El buscador espera a que la persona deje de escribir**, y una respuesta lenta nunca reemplaza a una más reciente.
- **La página y la API comparten dirección** mediante un proxy, así la cookie de sesión funciona sin abrir la API a otros sitios.
- **Los formularios muestran los errores de la API en cada campo** y llevan el cursor al primero por corregir.
- Se adapta al celular y al modo claro u oscuro del sistema.

El buscador, los filtros, la paginación y las tarjetas parten de la versión anterior de este repositorio, un explorador de personajes hecho con React.

## Base de datos

| Tabla | Qué guarda |
|---|---|
| `usuarios` | Personas que ingresan, con rol de supervisor o técnico |
| `maquinas` | Equipos de la planta y su estado |
| `ordenes` | Trabajos preventivos y correctivos, con responsable y vencimiento |
| `fallas` | Cada falla de una máquina, con o sin orden que la atienda |
| `sesiones` | Sesiones abiertas, con el hash del token |
| `intentos` | Cuántas veces intentó algo cada IP, durante 15 minutos |

Algunas decisiones:

- **Las reglas viven en la base.** PostgreSQL rechaza, por ejemplo, cerrar una orden sin describir el trabajo o sin haberla iniciado.
- **"Atrasada" se calcula, no se guarda.** La vista `ordenes_detalle` la obtiene con la fecha actual en Colombia, así nunca queda desactualizada.
- **Contraseñas con `scrypt`** y una sal distinta por usuario.
- **Los datos de ejemplo usan fechas relativas a hoy**, para que siempre haya órdenes atrasadas, en curso y por venir.

## Publicarlo

La página y la API van juntas en un proyecto de [Vercel](https://vercel.com), y la base en [Neon](https://neon.com). Los planes gratuitos alcanzan para una demo.

1. En Neon, crea un proyecto con **PostgreSQL 17** en **AWS US East (N. Virginia)**, la misma zona de la API, y copia la dirección de conexión con *pooling* activado.
2. En Vercel, importa este repositorio sin cambiar la configuración: ya está en `vercel.json`.
3. Antes de publicar, agrega estas variables solo para **Production**:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | La dirección de conexión de Neon |
| `DEMO_ACTIVA` | `true` |
| `DEMO_PASSWORD` | Una contraseña nueva para los usuarios de ejemplo |
| `CRON_SECRET` | Un texto al azar: `node -p "crypto.randomBytes(32).toString('hex')"` |

Cada publicación aplica las migraciones que falten y, si la base está vacía, carga los datos de ejemplo. La demo se reinicia sola entre las 3 y las 4 de la mañana, hora de Colombia.

**No uses `DEMO_ACTIVA=true` con datos reales:** permite entrar sin contraseña y borra todo cada día.

## Estructura

```
vercel.json           # Cómo se publica: rutas, cabeceras y reinicio diario
api/index.js          # Entrada de la API en Vercel

backend/
├── db/migraciones/   # Tablas y reglas, en archivos .sql numerados
├── scripts/          # Crear tablas, cargar datos de ejemplo y preparar la publicación
├── src/
│   ├── db/           # Conexión, migraciones y datos de ejemplo
│   ├── rutas/        # sesion, ordenes, maquinas, panel y tareas
│   ├── app.js        # Arma la API
│   ├── limites.js    # Cuántas veces se puede intentar algo
│   ├── sesiones.js   # Cookie, sesiones y permisos por rol
│   ├── servidor.js   # La enciende en local
│   └── vercel.js     # La entrega a Vercel
└── test/             # Pruebas contra una base PostgreSQL real

frontend/
├── src/
│   ├── componentes/  # Filtros, paginación, tarjetas, avisos y campos
│   ├── hooks/        # Consultas a la API y espera del buscador
│   ├── paginas/      # Ingreso, panel, órdenes y máquinas
│   ├── sesion/       # Quién ingresó y con qué rol
│   └── api.js        # Única puerta hacia la API
└── test/             # Pruebas de la aplicación completa con una API simulada
```

## Autor

**Leonardo Castro** — Ingeniero Mecatrónico y desarrollador Full Stack
[GitHub](https://github.com/hankcas)

Desarrollado con apoyo de Claude (Anthropic) como asistente de programación.

## Licencia

[MIT](LICENSE)
