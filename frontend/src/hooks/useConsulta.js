import { useEffect, useState } from "react";
import { pedir } from "../api";

/**
 * Trae datos de la API y los vuelve a pedir cuando cambia la ruta. Mientras llega
 * la respuesta nueva conserva la anterior, para que la lista no parpadee al filtrar.
 */
export function useConsulta(ruta) {
  const [intento, setIntento] = useState(0);
  const [respuesta, setRespuesta] = useState({ pedido: null, datos: null, error: null });
  const pedido = `${intento} ${ruta}`;

  useEffect(() => {
    const control = new AbortController();
    pedir(ruta, { signal: control.signal }).then(
      (datos) => {
        if (!control.signal.aborted) setRespuesta({ pedido, datos, error: null });
      },
      (error) => {
        if (!control.signal.aborted) setRespuesta({ pedido, datos: null, error });
      }
    );
    return () => control.abort(); // una respuesta vieja nunca pisa a una nueva
  }, [ruta, pedido]);

  return {
    datos: respuesta.datos,
    error: respuesta.error,
    cargando: respuesta.pedido !== pedido,
    recargar: () => setIntento((n) => n + 1),
    cambiarDatos: (cambio) => setRespuesta((r) => ({ ...r, datos: cambio(r.datos) })),
  };
}
