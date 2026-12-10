import styles from "./Paginacion.module.css";

function Paginacion({ pagina, paginas, onCambiar }) {
  if (paginas <= 1) return null;

  return (
    <nav className={styles.paginacion} aria-label="Paginación">
      <button type="button" className="boton" onClick={() => onCambiar(pagina - 1)} disabled={pagina === 1}>
        Anterior
      </button>
      <span>
        Página <strong>{pagina}</strong> de {paginas}
      </span>
      <button type="button" className="boton" onClick={() => onCambiar(pagina + 1)} disabled={pagina === paginas}>
        Siguiente
      </button>
    </nav>
  );
}

export default Paginacion;
