import { useState } from "react";
import { Link } from "react-router";
import { pedir } from "../../api";
import { useSesion } from "../../sesion/contexto";
import { ESTADO_MAQUINA } from "../../textos";
import { Aviso } from "../Avisos";
import Campo from "../Campo/Campo";
import Estado from "../Estado/Estado";
import styles from "./TarjetaMaquina.module.css";

function TarjetaMaquina({ maquina, onActualizar }) {
  const { esSupervisor } = useSesion();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  const cambiarEstado = async (estado) => {
    setGuardando(true);
    setError(null);
    try {
      const { maquina: nueva } = await pedir(`/maquinas/${maquina.id}`, { metodo: "PATCH", datos: { estado } });
      onActualizar(nueva);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <article className={styles.tarjeta}>
      <div className={styles.arriba}>
        <span className={styles.codigo}>{maquina.codigo}</span>
        <Estado valor={maquina.estado} />
      </div>
      <div>
        <h2>{maquina.nombre}</h2>
        <p className="suave">{maquina.ubicacion}</p>
      </div>

      <dl className={styles.datos}>
        <div>
          <dt>Órdenes abiertas</dt>
          <dd>{maquina.ordenes_abiertas}</dd>
        </div>
        <div>
          <dt>Fallas en 30 días</dt>
          <dd>{maquina.fallas_30_dias}</dd>
        </div>
      </dl>

      {esSupervisor && (
        <Campo
          como="select"
          etiqueta="Cambiar estado"
          value={maquina.estado}
          disabled={guardando}
          onChange={(e) => cambiarEstado(e.target.value)}
        >
          {Object.entries(ESTADO_MAQUINA).map(([valor, texto]) => (
            <option key={valor} value={valor}>{texto}</option>
          ))}
        </Campo>
      )}
      {error && <Aviso>{error}</Aviso>}

      <p className={styles.enlaces}>
        <Link to={`/ordenes?maquina=${maquina.id}`}>{esSupervisor ? "Ver órdenes" : "Ver mis órdenes"}</Link>
        {esSupervisor && <Link to={`/ordenes/nueva?maquina=${maquina.id}`}>Crear orden</Link>}
      </p>
    </article>
  );
}

export default TarjetaMaquina;
