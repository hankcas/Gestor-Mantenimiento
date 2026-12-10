import { Cargando, ErrorConReintento } from "../componentes/Avisos";
import TarjetaMaquina from "../componentes/TarjetaMaquina/TarjetaMaquina";
import Titulo from "../componentes/Titulo";
import { useConsulta } from "../hooks/useConsulta";
import styles from "./Maquinas.module.css";

function Maquinas() {
  const { datos, error, recargar, cambiarDatos } = useConsulta("/maquinas");

  const actualizar = (nueva) =>
    cambiarDatos(({ maquinas }) => ({ maquinas: maquinas.map((m) => (m.id === nueva.id ? nueva : m)) }));

  return (
    <>
      <Titulo>Máquinas</Titulo>
      {error && <ErrorConReintento error={error} onReintentar={recargar} />}
      {!datos && !error && <Cargando />}
      {datos && (
        <div className={styles.cuadricula}>
          {datos.maquinas.map((maquina) => (
            <TarjetaMaquina key={maquina.id} maquina={maquina} onActualizar={actualizar} />
          ))}
        </div>
      )}
    </>
  );
}

export default Maquinas;
