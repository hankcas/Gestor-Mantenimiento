import { ESTADO_MAQUINA, ESTADO_ORDEN } from "../../textos";
import styles from "./Estado.module.css";

const TEXTOS = { ...ESTADO_ORDEN, ...ESTADO_MAQUINA };

/** Etiqueta de estado de una orden o una máquina. El color acompaña al texto, no lo reemplaza. */
function Estado({ valor }) {
  return <span className={`${styles.estado} ${styles[valor]}`}>{TEXTOS[valor]}</span>;
}

export default Estado;
