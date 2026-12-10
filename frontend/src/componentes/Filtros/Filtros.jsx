import { useState } from "react";
import { ESTADO_ORDEN } from "../../textos";
import Buscador from "./Buscador";
import styles from "./Filtros.module.css";

function Filtros({ buscar, estado, maquina, maquinas, onCambiar }) {
  const [limpiezas, setLimpiezas] = useState(0);
  const hayFiltros = buscar || estado || maquina;

  const limpiar = () => {
    setLimpiezas((n) => n + 1); // empieza un buscador nuevo, sin texto a medio escribir
    onCambiar({ buscar: "", estado: "", maquina: "" });
  };

  return (
    <div className={styles.filtros}>
      <Buscador key={limpiezas} valor={buscar} onBuscar={(texto) => onCambiar({ buscar: texto })} />

      <select value={estado} onChange={(e) => onCambiar({ estado: e.target.value })} aria-label="Filtrar por estado">
        <option value="">Estado: todos</option>
        {Object.entries(ESTADO_ORDEN).map(([valor, texto]) => (
          <option key={valor} value={valor}>{texto}</option>
        ))}
      </select>

      <select value={maquina} onChange={(e) => onCambiar({ maquina: e.target.value })} aria-label="Filtrar por máquina">
        <option value="">Máquina: todas</option>
        {maquinas.map((m) => (
          <option key={m.id} value={m.id}>{m.codigo} {m.nombre}</option>
        ))}
      </select>

      {hayFiltros && (
        <button type="button" className="boton" onClick={limpiar}>
          Limpiar filtros
        </button>
      )}
    </div>
  );
}

export default Filtros;
