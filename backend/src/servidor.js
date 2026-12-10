import { crearApp } from "./app.js";
import { crearPool } from "./db/conexion.js";

const pool = crearPool();
const app = crearApp({
  pool,
  produccion: process.env.NODE_ENV === "production",
  demo: process.env.DEMO_ACTIVA === "true",
  proxies: Number(process.env.PROXIES ?? 0),
});

const puerto = Number(process.env.PORT ?? 3000);
app.listen(puerto, (error) => {
  if (error) throw error;
  console.log(`API escuchando en http://localhost:${puerto}`);
});
