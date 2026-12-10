import { useId } from "react";
import styles from "./Campo.module.css";

/** Etiqueta, control y mensaje de error unidos. como: "input", "select" o "textarea". */
function Campo({ etiqueta, error, como: Control = "input", ...props }) {
  const id = useId();
  return (
    <div className={styles.campo}>
      <label htmlFor={id}>{etiqueta}</label>
      <Control
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

export default Campo;
