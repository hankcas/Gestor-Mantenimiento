import { useEffect, useRef } from "react";
import styles from "./Avisos.module.css";

export function Cargando({ texto = "Cargando…" }) {
  return (
    <p className={styles.centrado} role="status">
      {texto}
    </p>
  );
}

export function ErrorConReintento({ error, onReintentar }) {
  return (
    <div className={styles.centrado} role="alert">
      <p>{error.message}</p>
      <button type="button" className="boton" onClick={onReintentar}>
        Reintentar
      </button>
    </div>
  );
}

/**
 * Mensaje corto. tono: "alerta" o "bien".
 * enfocar: lleva la vista hasta él, para cuando lo que cambió queda más abajo.
 */
export function Aviso({ tono = "alerta", enfocar = false, children }) {
  const aviso = useRef(null);

  useEffect(() => {
    if (enfocar) aviso.current.focus();
  }, [enfocar, children]);

  return (
    <p
      ref={aviso}
      tabIndex={enfocar ? -1 : undefined}
      className={`${styles.aviso} ${styles[tono]}`}
      role={tono === "alerta" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}
