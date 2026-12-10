import { Link } from "react-router";
import { Cargando, ErrorConReintento } from "../../componentes/Avisos";
import ListaOrdenes from "../../componentes/ListaOrdenes/ListaOrdenes";
import Titulo from "../../componentes/Titulo";
import { useConsulta } from "../../hooks/useConsulta";
import { plural } from "../../textos";
import styles from "./Panel.module.css";

function Panel() {
  const { datos, error, recargar } = useConsulta("/panel");

  return (
    <>
      <Titulo>Panel de la planta</Titulo>
      {error && <ErrorConReintento error={error} onReintentar={recargar} />}
      {!datos && !error && <Cargando />}
      {datos && <Contenido {...datos} />}
    </>
  );
}

function Contenido({ resumen, atrasadas, fallas_por_maquina: fallas }) {
  const maximo = Math.max(1, ...fallas.map((m) => m.fallas));

  return (
    <>
      <ul className={styles.cifras}>
        <Cifra a="/ordenes" valor={resumen.ordenes_abiertas} texto="Órdenes abiertas" />
        <Cifra
          a="/ordenes?estado=atrasada"
          valor={resumen.ordenes_atrasadas}
          texto="Órdenes atrasadas"
          alerta={resumen.ordenes_atrasadas > 0}
        />
        <Cifra
          a="/maquinas"
          valor={resumen.maquinas_detenidas}
          texto="Máquinas detenidas"
          alerta={resumen.maquinas_detenidas > 0}
        />
        <Cifra a="#fallas" valor={resumen.fallas_30_dias} texto="Fallas en 30 días" />
      </ul>

      <section className={styles.seccion}>
        <div className="encabezado">
          <h2>Órdenes atrasadas</h2>
          {resumen.ordenes_atrasadas > atrasadas.length && (
            <Link to="/ordenes?estado=atrasada">Ver las {resumen.ordenes_atrasadas}</Link>
          )}
        </div>
        {atrasadas.length ? (
          <ListaOrdenes ordenes={atrasadas} />
        ) : (
          <p className="bloque">Todo está al día. No hay órdenes vencidas.</p>
        )}
      </section>

      <section className={styles.seccion} id="fallas">
        <h2>Fallas por máquina en los últimos 30 días</h2>
        <ul className={`bloque ${styles.barras}`}>
          {fallas.map((m) => (
            <li key={m.id}>
              <Link
                to={`/ordenes?maquina=${m.id}`}
                title={`${m.codigo} ${m.nombre}: ${plural(m.fallas, "falla", "fallas")}. Ver sus órdenes`}
              >
                <span className={styles.nombre}>{m.nombre}</span>
                <span className={styles.riel}>
                  <span className={styles.barra} style={{ width: `${(m.fallas / maximo) * 100}%` }} />
                </span>
                <span className={styles.cantidad}>{m.fallas}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Cifra({ a, valor, texto, alerta }) {
  return (
    <li>
      <Link to={a} className={alerta ? styles.alerta : undefined}>
        <strong>{valor}</strong> <span>{texto}</span>
      </Link>
    </li>
  );
}

export default Panel;
