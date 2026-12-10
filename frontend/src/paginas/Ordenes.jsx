import { Link, useSearchParams } from "react-router";
import { Cargando, ErrorConReintento } from "../componentes/Avisos";
import Filtros from "../componentes/Filtros/Filtros";
import ListaOrdenes from "../componentes/ListaOrdenes/ListaOrdenes";
import Paginacion from "../componentes/Paginacion/Paginacion";
import Titulo from "../componentes/Titulo";
import { useConsulta } from "../hooks/useConsulta";
import { useSesion } from "../sesion/contexto";
import { plural } from "../textos";

function Ordenes() {
  const { esSupervisor } = useSesion();
  // Los filtros viven en la dirección: se conservan al volver atrás y se pueden compartir
  const [parametros, setParametros] = useSearchParams();
  const filtro = (nombre) => parametros.get(nombre) ?? "";

  const consulta = new URLSearchParams();
  for (const nombre of ["buscar", "estado", "maquina", "pagina"]) {
    if (filtro(nombre)) consulta.set(nombre, filtro(nombre));
  }
  const { datos, error, cargando, recargar } = useConsulta(`/ordenes?${consulta}`);
  const { datos: lista } = useConsulta("/maquinas");

  const cambiar = (cambios, opciones) => {
    const nuevos = new URLSearchParams(consulta);
    nuevos.delete("pagina"); // cualquier cambio de filtro vuelve a la primera página
    for (const [nombre, valor] of Object.entries(cambios)) {
      if (valor) nuevos.set(nombre, valor);
      else nuevos.delete(nombre);
    }
    setParametros(nuevos, opciones);
  };

  const cambiarPagina = (pagina) => {
    cambiar({ pagina: String(pagina) });
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <div className="encabezado">
        <Titulo>{esSupervisor ? "Órdenes" : "Mis órdenes"}</Titulo>
        {esSupervisor && (
          <Link to="/ordenes/nueva" className="boton principal">
            Crear orden
          </Link>
        )}
      </div>

      <Filtros
        buscar={filtro("buscar")}
        estado={filtro("estado")}
        maquina={filtro("maquina")}
        maquinas={lista?.maquinas ?? []}
        onCambiar={(cambios) => cambiar(cambios, { replace: true })}
      />

      {error && !cargando && <ErrorConReintento error={error} onReintentar={recargar} />}
      {!datos && cargando && <Cargando />}
      {datos && (
        <>
          <p className="suave" role="status">
            {datos.total ? plural(datos.total, "orden", "órdenes") : "Ninguna orden coincide con lo que buscas."}
          </p>
          {datos.total > 0 && (
            <div className={cargando ? "actualizando" : undefined} aria-busy={cargando}>
              <ListaOrdenes ordenes={datos.ordenes} />
            </div>
          )}
          <Paginacion pagina={datos.pagina} paginas={datos.paginas} onCambiar={cambiarPagina} />
        </>
      )}
    </>
  );
}

export default Ordenes;
