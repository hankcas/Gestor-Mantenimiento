import styles from "./Marco.module.css";

function Marca() {
  return (
    <span className={styles.marca}>
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
        <path fill="currentColor" fillRule="evenodd" d="M16 2 28 9v14l-12 7L4 23V9zm0 8a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" />
      </svg>
      Gestor de mantenimiento
    </span>
  );
}

export default Marca;
