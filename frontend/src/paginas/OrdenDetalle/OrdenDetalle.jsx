import { useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { pedir } from "../../api";
import { Aviso, Cargando, ErrorConReintento } from "../../componentes/Avisos";
import Campo from "../../componentes/Campo/Campo";
import Estado from "../../componentes/Estado/Estado";
import Titulo from "../../componentes/Titulo";
import { useConsulta } from "../../hooks/useConsulta";
import { useSesion } from "../../sesion/contexto";
import { PRIORIDAD, TIPO, fecha, momento, plazo } from "../../textos";
import styles from "./OrdenDetalle.module.css";

function OrdenDetalle() {
  const { id } = useParams();
  const { state } = useLocation();
  // Al pasar a otra orden se empieza de cero, sin mostrar por un momento la anterior
  return <Detalle key={id} id={id} volver={state?.volver} creada={state?.creada} />;
}

function Detalle({ id, volver, creada }) {
  const { esSupervisor } = useSesion();
  const { datos, error, recargar, cambiarDatos } = useConsulta(`/ordenes/${encodeURIComponent(id)}`);
  const [mensaje, setMensaje] = useState(creada ? "Orden creada. El técnico ya la puede ver." : null);

  const regreso = (
    <p>
      <Link to={volver ?? "/ordenes"}>{volver === "/panel" ? "Volver al panel" : "Volver a las órdenes"}</Link>
    </p>
  );

  if (error?.estado === 404) {
    return (
      <>
        {regreso}
        <Titulo>No encontramos esa orden</Titulo>
        <p>{esSupervisor ? "Revisa el número de la orden." : "Puede que no exista o que esté asignada a otra persona."}</p>
      </>
    );
  }
  if (error) return <ErrorConReintento error={error} onReintentar={recargar} />;
  if (!datos) return <Cargando />;

  const { orden } = datos;
  const alAvanzar = (nueva, texto) => {
    cambiarDatos(() => ({ orden: nueva }));
    setMensaje(texto);
  };

  return (
    <>
      {regreso}
      {mensaje && (
        <Aviso tono="bien" enfocar>
          {mensaje}
        </Aviso>
      )}

      <div>
        <p className={styles.numero}>OT-{orden.id}</p>
        <div className={styles.titulo}>
          <Titulo>{orden.titulo}</Titulo>
          {orden.atrasada && <Estado valor="atrasada" />}
          <Estado valor={orden.estado} />
        </div>
      </div>

      <div className={styles.columnas}>
        <div className={styles.principal}>
          <section className="bloque">
            <h2>Qué hay que hacer</h2>
            <p className={styles.texto}>{orden.descripcion || "El supervisor no agregó más detalles."}</p>
          </section>

          {orden.trabajo_realizado && (
            <section className="bloque">
              <h2>Trabajo realizado</h2>
              <p className={styles.texto}>{orden.trabajo_realizado}</p>
            </section>
          )}

          {orden.estado !== "cerrada" &&
            (esSupervisor ? (
              <p className="suave">{orden.tecnico_nombre} registra el avance cuando inicia y cierra el trabajo.</p>
            ) : (
              <Avance orden={orden} onAvanzar={alAvanzar} onCambioAjeno={recargar} />
            ))}
        </div>

        <dl className={`bloque ${styles.datos}`}>
          <Dato nombre="Máquina">
            {orden.maquina_nombre} ({orden.maquina_codigo})
          </Dato>
          <Dato nombre="Técnico">{orden.tecnico_nombre}</Dato>
          <Dato nombre="Tipo">{TIPO[orden.tipo]}</Dato>
          <Dato nombre="Prioridad">{PRIORIDAD[orden.prioridad]}</Dato>
          <Dato nombre="Vencimiento">
            {fecha(orden.vence_el)}
            {orden.estado !== "cerrada" && <span className="suave">, {plazo(orden.vence_el)}</span>}
          </Dato>
          <Dato nombre="Creada">{momento(orden.creada_en)}</Dato>
          {orden.iniciada_en && <Dato nombre="Iniciada">{momento(orden.iniciada_en)}</Dato>}
          {orden.cerrada_en && <Dato nombre="Cerrada">{momento(orden.cerrada_en)}</Dato>}
        </dl>
      </div>
    </>
  );
}

function Dato({ nombre, children }) {
  return (
    <div>
      <dt>{nombre}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Lo que el técnico puede hacer: iniciar el trabajo y después cerrarlo contando qué hizo. */
function Avance({ orden, onAvanzar, onCambioAjeno }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  const avanzar = async (paso, datos, mensaje) => {
    setEnviando(true);
    setError(null);
    try {
      const { orden: nueva } = await pedir(`/ordenes/${orden.id}/${paso}`, { metodo: "POST", datos });
      onAvanzar(nueva, mensaje);
    } catch (e) {
      setError(e);
      if (e.estado === 409) onCambioAjeno(); // la orden cambió en otra pestaña: se muestra como está
    } finally {
      setEnviando(false);
    }
  };

  const cerrar = (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(evento.currentTarget));
    avanzar("cerrar", datos, "Orden cerrada. Buen trabajo.");
  };

  if (orden.estado === "pendiente") {
    return (
      <div className={styles.avance}>
        {error && <Aviso>{error.message}</Aviso>}
        <button
          type="button"
          className="boton principal"
          disabled={enviando}
          onClick={() => avanzar("iniciar", undefined, "Trabajo iniciado. Al terminar, cierra la orden.")}
        >
          {enviando ? "Iniciando…" : "Iniciar trabajo"}
        </button>
      </div>
    );
  }

  return (
    <form className={`bloque ${styles.avance}`} onSubmit={cerrar} noValidate>
      {error && !error.campos.trabajo_realizado && <Aviso>{error.message}</Aviso>}
      <Campo
        como="textarea"
        etiqueta="Qué trabajo se hizo"
        name="trabajo_realizado"
        rows={4}
        maxLength={2000}
        error={error?.campos.trabajo_realizado}
      />
      <button type="submit" className="boton principal" disabled={enviando}>
        {enviando ? "Cerrando…" : "Cerrar orden"}
      </button>
    </form>
  );
}

export default OrdenDetalle;
