import { Link, useLocation } from "react-router";
import { useSesion } from "../../sesion/contexto";
import { TIPO, momento, plazo } from "../../textos";
import Estado from "../Estado/Estado";
import styles from "./ListaOrdenes.module.css";

function ListaOrdenes({ ordenes }) {
  const { esSupervisor } = useSesion();
  const { pathname, search } = useLocation();

  return (
    <ul className={styles.lista}>
      {ordenes.map((orden) => (
        <li key={orden.id}>
          {/* Se recuerda la dirección con sus filtros, para volver al mismo punto */}
          <Link to={`/ordenes/${orden.id}`} state={{ volver: pathname + search }} className={styles.fila}>
            <span className={styles.numero}>OT-{orden.id}</span>
            <span className={styles.textos}>
              <strong>{orden.titulo}</strong>
              <span>
                {[
                  orden.maquina_nombre,
                  TIPO[orden.tipo],
                  esSupervisor && orden.tecnico_nombre,
                  orden.prioridad === "alta" && "Prioridad alta",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span className={styles.situacion}>
              <Estado valor={orden.atrasada ? "atrasada" : orden.estado} />
              <span>{orden.estado === "cerrada" ? momento(orden.cerrada_en) : plazo(orden.vence_el)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default ListaOrdenes;
