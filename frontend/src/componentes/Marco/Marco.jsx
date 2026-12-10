import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useSesion } from "../../sesion/contexto";
import { Aviso } from "../Avisos";
import Marca from "./Marca";
import styles from "./Marco.module.css";

/** Encabezado, menú y pie que comparten todas las páginas después de ingresar. */
function Marco() {
  const { usuario, esSupervisor, salir } = useSesion();
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const [error, setError] = useState(null);
  const contenido = useRef(null);
  const anterior = useRef(pathname);

  // Al cambiar de página se vuelve arriba y el lector de pantalla empieza por el contenido
  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    window.scrollTo(0, 0);
    contenido.current.focus({ preventScroll: true });
  }, [pathname]);

  const alSalir = async () => {
    setError(null);
    try {
      await salir();
      navegar("/"); // quien ingrese después empieza por su página de inicio
    } catch (e) {
      setError(`No se pudo cerrar la sesión. ${e.message}`);
    }
  };

  return (
    <div className={styles.marco}>
      <header className={styles.barra}>
        <div className={styles.interior}>
          <Marca />
          <nav className={styles.menu} aria-label="Principal">
            {esSupervisor && <NavLink to="/panel">Panel</NavLink>}
            <NavLink to="/ordenes">{esSupervisor ? "Órdenes" : "Mis órdenes"}</NavLink>
            <NavLink to="/maquinas">Máquinas</NavLink>
          </nav>
          <div className={styles.persona}>
            <p>
              {usuario.nombre}
              <span>{esSupervisor ? "Supervisor" : "Técnico"}</span>
            </p>
            <button type="button" onClick={alSalir}>
              Salir
            </button>
          </div>
        </div>
      </header>

      <main ref={contenido} tabIndex={-1} className={styles.contenido}>
        {error && <Aviso>{error}</Aviso>}
        <Outlet />
      </main>

      <footer className={styles.pie}>
        Datos ficticios de una planta de ejemplo. Hecho por{" "}
        <a href="https://github.com/hankcas" target="_blank" rel="noreferrer">
          Leonardo Castro
        </a>
      </footer>
    </div>
  );
}

export default Marco;
