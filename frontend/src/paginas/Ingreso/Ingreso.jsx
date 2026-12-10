import { useState } from "react";
import { Aviso } from "../../componentes/Avisos";
import Campo from "../../componentes/Campo/Campo";
import Marca from "../../componentes/Marco/Marca";
import { useConsulta } from "../../hooks/useConsulta";
import { useSesion } from "../../sesion/contexto";
import styles from "./Ingreso.module.css";

function Ingreso() {
  const { aviso, ingresar, ingresarDemo } = useSesion();
  const { datos: demo } = useConsulta("/sesion/demo");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  // Si el ingreso sale bien esta página desaparece: solo hay que atender el error
  const intentar = async (accion) => {
    setEnviando(true);
    setError(null);
    try {
      await accion();
    } catch (e) {
      setError(e);
      setEnviando(false);
    }
  };

  const enviar = (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(evento.currentTarget));
    intentar(() => ingresar(datos));
  };

  return (
    <main className={styles.pantalla}>
      <title>Ingresar | Gestor de mantenimiento</title>
      <div className={styles.presentacion}>
        <Marca />
        <h1>Órdenes, atrasos y fallas de la planta en un solo lugar</h1>
      </div>

      <div className={styles.ingreso}>
        {aviso && !error && <Aviso>{aviso}</Aviso>}
        {error && <Aviso>{error.message}</Aviso>}

        {demo?.activa && (
          <section className={styles.demo}>
            <h2>Prueba la demo sin registrarte</h2>
            <p className="suave">Los datos son ficticios y se reinician cada día, así que puedes cambiar lo que quieras.</p>
            <button type="button" disabled={enviando} onClick={() => intentar(() => ingresarDemo("supervisor"))}>
              <strong>Entrar como supervisor</strong>
              <span>Ve el panel, crea órdenes y las asigna</span>
            </button>
            <button type="button" disabled={enviando} onClick={() => intentar(() => ingresarDemo("tecnico"))}>
              <strong>Entrar como técnico</strong>
              <span>Inicia y cierra las órdenes que le asignaron</span>
            </button>
          </section>
        )}

        <form onSubmit={enviar} noValidate>
          <h2>Ingresa con tu cuenta</h2>
          <Campo etiqueta="Correo" name="correo" type="email" autoComplete="username" error={error?.campos.correo} />
          <Campo
            etiqueta="Contraseña"
            name="clave"
            type="password"
            autoComplete="current-password"
            error={error?.campos.clave}
          />
          {/* Con la demo activa, la acción principal es entrar a ella */}
          <button type="submit" className={demo?.activa ? "boton" : "boton principal"} disabled={enviando}>
            {enviando ? "Ingresando…" : "Ingresar"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default Ingreso;
