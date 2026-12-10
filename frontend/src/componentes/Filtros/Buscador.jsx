import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useDebounce } from "../../hooks/useDebounce";

/** Caja de búsqueda que avisa cuando la persona deja de escribir, no en cada tecla. */
function Buscador({ valor, onBuscar }) {
  const [texto, setTexto] = useState(valor);
  const reposado = useDebounce(texto).trim();
  const enviado = useRef(valor); // lo último que se buscó desde aquí

  const enviar = useEffectEvent((busqueda) => {
    if (busqueda === enviado.current) return;
    enviado.current = busqueda;
    onBuscar(busqueda);
  });
  useEffect(() => enviar(reposado), [reposado]);

  // La búsqueda también puede cambiar desde fuera: el botón Atrás o un enlace del menú
  const recibir = useEffectEvent((busqueda) => {
    if (busqueda === enviado.current) return;
    enviado.current = busqueda;
    setTexto(busqueda);
  });
  useEffect(() => recibir(valor), [valor]);

  return (
    <input
      type="search"
      placeholder="Buscar por trabajo, máquina u OT"
      value={texto}
      maxLength={100}
      onChange={(e) => setTexto(e.target.value)}
      aria-label="Buscar órdenes"
    />
  );
}

export default Buscador;
